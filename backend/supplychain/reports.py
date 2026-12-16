from . import edi
from .models import User
from .workflow import visible, payload, Problem, tracking_state


def detail(m):
    return dict(id=m.pk, kind=m.kind, raw=m.raw, sent_at=m.sent_at,
                sender=m.sender.get_full_name() or m.sender.username,
                recipient=m.recipient.get_full_name() or m.recipient.username,
                sender_id=m.sender_id, status=m.status, replaces=m.replaces_id,
                decoded=edi.parse(m.raw))


def serialize(user,s):
    customs = user.role == 'customs'
    messages = [detail(m) for m in s.messages.all()
                if not customs or (s.submitted_at and m.sent_at>=s.submitted_at and m.kind=='IFTSTA')]
    events = [dict(stage=e.stage, timestamp=e.timestamp, actor=e.actor.get_full_name() or e.actor.username)
              for e in s.events.all() if not customs or e.timestamp>=s.submitted_at]
    tracking = tracking_state(s, (e['stage'] for e in events))
    container_status = 'cleared' if tracking == 'cleared' else next(
        (e['stage'] for e in reversed(events) if e['stage'] in edi.STATUS), s.status)
    return dict(payload(s), id=s.pk, owner=s.owner_id, carrier=s.carrier_id,
                tracking=tracking, container_status=container_status,
                status=s.status, version=s.version, messages=messages, events=events,
                preview=s.preview if s.owner_id==user.id else '', manifest=s.manifest,
                cleared_at=s.cleared_at,submitted_at=s.submitted_at)


def report(user,route,pk):
    from django.db.models import Prefetch
    from .models import Event, Message
    qs = visible(user).prefetch_related(
        Prefetch('messages', queryset=Message.objects.select_related('sender','recipient').order_by('id')),
        Prefetch('events', queryset=Event.objects.select_related('actor').order_by('id')))
    if route=='customs':
        qs=qs.filter(submitted_at__isnull=False)
    if route=='shipments' and pk:
        qs=qs.filter(pk=pk)
    ships=[serialize(user,s) for s in qs]
    if route=='messages' and pk:
        for s in ships:
            for m in s['messages']:
                if m['id']==pk:
                    return m
        raise Problem()
    if pk and not ships:
        raise Problem()
    result=dict(shipments=ships)
    if user.role in ('manager','forwarder'):
        result['carriers']=[dict(id=u.pk,name=u.get_full_name() or u.username)
                            for u in User.objects.filter(role='carrier',is_active=True)]
        result['kpi']=metrics(qs)
    return result


def metrics(ships):
    points=[]
    documents=accurate=0
    for s in ships:
        logs=[e.accurate for e in s.events.all() if e.accurate is not None]
        documents+=len(logs)
        accurate+=sum(logs)
        if s.cleared_at and s.sent_at and s.submitted_at:
            points.append(dict(ref=s.ref,
                lead=(s.cleared_at-s.sent_at).total_seconds()/3600,
                customs=(s.cleared_at-s.submitted_at).total_seconds()/3600,
                accuracy=100*sum(logs)/len(logs) if logs else None))
    def average(key):
        return sum(p[key] for p in points)/len(points) if points else None
    return dict(points=points,lead=average('lead'),customs=average('customs'),
                accuracy=100*accurate/documents if documents else None,
                documents=documents,accurate=accurate)
