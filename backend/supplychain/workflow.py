import re
from decimal import Decimal
from django.db import transaction
from django.utils.timezone import now
from .models import User, Shipment, Event, Message
from . import edi

TRACKING = ('loaded', 'departed', 'arrived')
WEIGHT_TRANSLATION = str.maketrans('٠١٢٣٤٥٦٧٨٩٫', '0123456789.')


def input_value(key, value):
    value = str(value).strip()
    return value.translate(WEIGHT_TRANSLATION) if key == 'weight' else value


def tracking_state(s, stages):
    # Clearance wins even if older application versions appended later events.
    if s.cleared_at or s.status == 'cleared':
        return 'cleared'
    reached = set(stages)
    return next((stage for stage in reversed(TRACKING) if stage in reached), '')


class Problem(Exception):
    def __init__(self, code='forbidden', status=403, fields=None):
        self.code, self.status, self.fields = code, status, fields or {}


def visible(user):
    items = Shipment.objects.order_by('-created_at')
    if user.role == 'manager':
        return items
    if user.role == 'forwarder':
        return items.filter(owner=user)
    if user.role == 'carrier':
        return items.filter(carrier=user, sent_at__isnull=False)
    return items.filter(submitted_at__isnull=False)


def payload(s):
    fields = {k: getattr(s,k) for k in edi.FIELDS}
    fields['weight'] = format(s.weight.normalize(), 'f') if s.weight is not None else ''
    return dict(fields, ref=s.ref, confirmation=s.confirmation, bill=s.bill,
                issued_at=s.issued_at.isoformat() if s.issued_at else '')


def address(user):
    return f'U{user.pk}'


def deliver(s, user, target, purpose, at, raw='', previous=None, fields=None):
    fields = fields or payload(s)
    old = edi.parse(previous.raw)['control'] if previous else ''
    raw = raw or edi.generate(fields, purpose, address(user), address(target), at, old)
    parsed = edi.parse(raw)
    expected = dict(ref=s.ref, sender=address(user), recipient=address(target),
                    purpose=purpose, previous=old, **{k:fields[k] for k in edi.FIELDS})
    if any(parsed.get(k) != v for k, v in expected.items()):
        raise Problem('edi',400)
    kind = edi.KINDS['tracking' if purpose in edi.STATUS else purpose][0]
    return Message.objects.create(shipment=s, sender=user, recipient=target, kind=kind,
                                  raw=raw, sent_at=at, purpose=purpose, replaces=previous)


def record(s, user, stage, at, message=None, change=True):
    if change:
        s.status = stage
    s.version += 1
    s.save()
    last = s.events.order_by('-id').first()
    Event.objects.create(shipment=s, actor=user, stage=stage, timestamp=at, message=message,
        duration_hours=(at-last.timestamp).total_seconds()/3600 if last else None,
        lead_time_hours=(at-s.sent_at).total_seconds()/3600 if stage=='cleared' else None,
        accurate=True if message and message.kind != 'IFTSTA' and not message.replaces_id else None)
    return s


def booking(s, data, user, stage, at):
    if s.sent_at or (s.pk and s.owner_id != user.pk):
        raise Problem()
    fields = {k: input_value(k, data.get(k,'')) for k in edi.FIELDS}
    for k in ('equipment','container','loading','discharge'):
        fields[k] = fields[k].upper()
    errors = edi.validate(fields, stage == 'draft')
    carrier = User.objects.filter(pk=data.get('carrier') or None, role='carrier', is_active=True).first()
    if not carrier and (stage != 'draft' or data.get('carrier')):
        errors['carrier'] = 'required'
    if errors:
        raise Problem('invalid',400,errors)
    for k,v in fields.items():
        setattr(s,k,v if k != 'weight' else (Decimal(v) if v else None))
    s.carrier = carrier
    s.preview = ''
    if stage == 'generate':
        s.preview = edi.generate(payload(s), 'sent', address(user), address(carrier), at)
        edi.parse(s.preview)
    return record(s,user,'ready' if s.preview else 'draft',at)


ROLES = {
    'draft': ('forwarder','manager'), 'generate': ('forwarder','manager'),
    'send': ('forwarder','manager'), 'confirm': ('carrier','manager'),
    'instructions': ('forwarder','manager'), 'issue': ('carrier',),
    'bill': ('forwarder','manager'), 'submit': ('carrier',),
    'review': ('customs','manager'), 'clear': ('customs','manager'),
    'track': ('carrier','manager'), 'correct': User.roles,
}


@transaction.atomic
def act(user, route, data, at=None):
    at = at or now()
    if user.role not in ROLES.get(route, ()):
        raise Problem()
    if 'raw' in data or 'preview' in data:
        raise Problem('edi',400)
    ref = data.get('ref','')
    if not isinstance(ref,str) or not re.fullmatch('SH-[A-Z0-9]{8}',ref):
        raise Problem('invalid',400)
    s = visible(user).filter(ref=ref).first()
    if not s:
        if route not in ('draft','generate') or Shipment.objects.filter(ref=ref).exists():
            raise Problem()
        s = Shipment(ref=ref,owner=user,created_at=at)
    if s.version != data.get('version',0):
        raise Problem('stale',409)
    if route in ('draft','generate'):
        return booking(s,data,user,route,at)
    if route == 'send':
        if s.owner_id != user.pk or s.status != 'ready' or not s.carrier.is_active or s.carrier.role!='carrier':
            raise Problem('stale',409)
        s.sent_at = at
        message = deliver(s,user,s.carrier,'sent',at,s.preview)
        s.preview = ''
        return record(s,user,'sent',at,message)
    return advance(s,user,route,data,at)

TRANSITIONS = {
    'confirm': ('sent','confirmed'), 'instructions': ('confirmed','instructions'),
    'issue': ('instructions','issued'), 'bill': ('issued','billSent'),
    'submit': ('billSent','submitted'), 'review': ('submitted','reviewed'),
    'clear': ('reviewed','cleared'),
}


def correction(s,user,data,at):
    old = s.messages.filter(pk=data.get('message'),sender=user,replacement=None).first()
    if not old or old.kind=='IFTSTA':
        raise Problem()
    fields = edi.parse(old.raw)
    values = {k: input_value(k, data[k]) for k in edi.FIELDS if k in data}
    changed = {k: v for k, v in values.items() if v != fields[k]}
    if not changed:
        raise Problem('noChange',400)
    fields.update(changed)
    errors = edi.validate(fields)
    if errors:
        raise Problem('invalid',400,errors)
    msg = deliver(s,user,old.recipient,old.purpose,at,previous=old,fields=fields)
    Event.objects.filter(message=old,accurate=True).update(accurate=False)
    if not s.manifest:
        for k,value in changed.items():
            setattr(s,k,Decimal(value) if k=='weight' else value)
    return record(s,user,'corrected',at,msg,False)


def advance(s,user,route,data,at):
    if route=='correct':
        return correction(s,user,data,at)
    if route=='track':
        purpose=data.get('tracking')
        if not s.confirmation or purpose not in TRACKING:
            raise Problem('invalid',400)
        current = tracking_state(s, s.events.values_list('stage', flat=True))
        if current == 'cleared':
            raise Problem('trackingClosed', 409)
        if current == purpose:
            raise Problem('trackingDuplicate', 409)
        if current and TRACKING.index(purpose) < TRACKING.index(current):
            raise Problem('trackingBackward', 409)
        message=deliver(s,user,s.owner,purpose,at)
        return record(s,user,purpose,at,message,False)
    before,stage=TRANSITIONS[route]
    if route=='issue' and (not s.confirmation or not s.messages.filter(kind='IFTMBC').exists()):
        raise Problem('waitConfirm',409)
    if route=='submit':
        manifest=payload(s)
        errors=edi.validate(manifest)
        for key in ('ref','bill','confirmation','issued_at'):
            if not manifest[key]:
                errors[key]='required'
        if errors:
            raise Problem('invalid',400,errors)
    if s.status!=before:
        raise Problem('stale',409)
    message=None
    if route=='confirm':
        s.confirmation='BC-'+s.ref[3:]
        message=deliver(s,user,s.owner,stage,at)
    elif route in ('instructions','bill'):
        message=deliver(s,user,s.carrier,stage,at)
    elif route=='issue':
        s.bill='BL-'+s.ref[3:]
        s.issued_at=at
    else:
        if route=='submit':
            s.manifest=manifest
            s.submitted_at=at
        elif route=='clear':
            s.cleared_at=at
        message=deliver(s,user,s.owner,stage,at)
    return record(s,user,stage,at,message)
