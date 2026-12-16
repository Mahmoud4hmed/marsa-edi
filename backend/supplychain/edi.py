"""Closed D.99B trading profile. One message per interchange, UTC."""
import re
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

FIELDS = ('exporter', 'importer', 'equipment', 'container', 'loading', 'discharge', 'weight')
KINDS = {'sent': ('IFTMBF', '335'), 'confirmed': ('IFTMBC', '770'),
         'instructions': ('IFTMIN', '610'), 'billSent': ('IFTMIN', '705'),
         'tracking': ('IFTSTA', '77')}
STATUS = ('submitted', 'reviewed', 'cleared', 'loaded', 'departed', 'arrived')
SPECIAL = "+:'?*"


def digit(prefix):
    alphabet = '0123456789A BCDEFGHIJK LMNOPQRSTU VWXYZ'
    return str(sum(alphabet.index(c) << i for i, c in enumerate(prefix)) % 11 % 10)


def validate(fields, draft=False):
    errors = {}
    for key in FIELDS:
        value = fields.get(key)
        if not value:
            if not draft:
                errors[key] = 'required'
        elif key == 'container':
            if not re.fullmatch('[A-Z]{3}U[0-9]{7}', value) or digit(value[:10]) != value[-1]:
                errors[key] = 'iso'
        elif key == 'weight':
            if not re.fullmatch(r'[0-9]{1,5}(\.[0-9]{1,3})?', value) or not 0 < Decimal(value) <= 30480:
                errors[key] = 'limit'
        elif key in ('loading','discharge'):
            if not re.fullmatch('[A-Z]{2}[A-Z2-9]{3}', value):
                errors[key] = 'portCode'
        elif key == 'equipment':
            if not re.fullmatch('[A-Z0-9]{2}[A-Z][0-9]', value):
                errors[key] = 'typeCode'
        elif len(value) > 70 or not value.isprintable() or value != value.strip():
            errors[key] = 'nameError'
    return errors


def escape(value):
    return ''.join(('?' if c in SPECIAL else '') + c for c in value)


def generate(f, purpose, sender, receiver, when, previous='', control=None, legacy=False):
    status = purpose in STATUS
    kind, code = KINDS['tracking' if status else purpose]
    control = control or uuid4().hex[:12].upper()
    ref = f['ref']
    if (validate(f) or not re.fullmatch('SH-[A-Z0-9]{8}', ref)
            or not re.fullmatch('[A-F0-9]{12}', control)
            or any(not re.fullmatch('U[1-9][0-9]*', x) for x in (sender, receiver))
            or (previous and not re.fullmatch('[A-F0-9]{12}', previous))):
        raise ValueError('edi')
    # Keep the sample syntax for its repertoire. Unicode names need level Y.
    basic = bool(re.fullmatch(r"[ A-Z0-9.,()/'?:+=-]+", f['exporter'] + f['importer']))
    syntax = 'UNOA:2' if basic else 'UNOY:4'
    stamp = when.strftime('%y%m%d:%H%M' if basic else '%Y%m%d:%H%M')
    rows = [f'UNB+{syntax}+{sender}+{receiver}+{stamp}+{control}',
            f'UNH+1+{kind}:D:99B:UN', f"BGM+{code}+{ref}+{5 if previous else 9}"]
    if previous:
        rows.append('RFF+ACW:' + previous)
    if purpose in ('confirmed', 'instructions', 'billSent'):
        if not re.fullmatch(r'BC-[A-Z0-9]{8}', f['confirmation']):
            raise ValueError('edi')
        rows.append('RFF+BN:' + f['confirmation'])
    if purpose == 'billSent':
        if not re.fullmatch(r'BL-[A-Z0-9]{8}', f['bill']):
            raise ValueError('edi')
        rows.append('RFF+BM:' + f['bill'])
        rows.append('DTM+137:'+datetime.fromisoformat(f['issued_at']).strftime('%Y%m%d%H%M')+':203')
    parties = []
    for key, qualifier in [('exporter','CZ'), ('importer','CN')]:
        name = f[key]
        parts = ':'.join(escape(name[i:i+35]) for i in range(0, len(name), 35))
        parties.append(f'NAD+{qualifier}+++{parts}')
    if status:
        rows.extend(parties)
        rows.append(f'CNI+1+{ref}')
        if legacy:
            rows.append('STS+1+ZZZ:::'+purpose.upper())
    elif not legacy:
        # Main carriage by sea. The port LOC groups follow transport details.
        rows.append('TDT+20++1')
    rows.extend(['LOC+9+'+f['loading'], 'LOC+11+'+f['discharge']])
    if status and not legacy:
        rows.append('STS+1+ZZZ:::'+purpose.upper())
    elif not status:
        rows.extend(parties)
    rows.extend([f"EQD+CN+{f['container']}+{f['equipment']}", 'MEA+AAE+G+KGM:'+f['weight']])
    rows.extend([f'UNT+{len(rows)}+1', 'UNZ+1+'+control])
    return "'\n".join(rows)+"'"


def tokenize(raw):
    rows, row, word, released = [], [], '', False
    for ch in raw:
        if released:
            if ch not in SPECIAL:
                raise ValueError('escape')
            word += ch
            released = False
        elif ch == '?':
            released = True
        elif ch in "+:'":
            row.append(word)
            word = ''
            if ch == "'":
                rows.append(row)
                row = []
        elif ch != '\n':
            word += ch
    if row or word or released:
        raise ValueError('truncated')
    return rows


def parse(raw):
    """Decode fields, then require canonical structure, matching counts and references."""
    try:
        rows = tokenize(raw)
        _, level, version, sender, receiver, date, time, control = rows[0]
        when = datetime.strptime(date+time, '%y%m%d%H%M' if version == '2' else '%Y%m%d%H%M')
        purpose = next(k for k, v in KINDS.items() if (rows[1][2], rows[2][1]) == v)
        fields = {'ref': rows[2][2]}
        previous = ''
        for row in rows[3:-2]:
            if row[0] == 'NAD':
                fields[{'CZ':'exporter','CN':'importer'}[row[1]]] = ''.join(row[4:])
            elif row[0] == 'LOC':
                fields[{'9':'loading','11':'discharge'}[row[1]]] = row[2]
            elif row[0] == 'EQD':
                fields.update(container=row[2], equipment=row[3])
            elif row[0] == 'MEA':
                fields['weight'] = row[4]
            elif row[0] == 'RFF':
                if row[1] == 'ACW':
                    previous = row[2]
                else:
                    fields[{'BN':'confirmation','BM':'bill'}[row[1]]] = row[2]
            elif row[0] == 'DTM':
                issued = datetime.strptime(row[2], '%Y%m%d%H%M').replace(tzinfo=timezone.utc)
                fields['issued_at'] = issued.isoformat()
            elif row[0] == 'STS':
                purpose = row[-1].lower()
        # Keep already accepted sample-style interchanges readable without rewriting them.
        tags = [r[0] for r in rows]
        legacy = (tags.index('STS') < tags.index('LOC') if purpose in STATUS else 'TDT' not in tags)
        if generate(fields, purpose, sender, receiver, when, previous, control, legacy) != raw:
            raise ValueError('structure')
        return dict(fields, purpose=purpose, sender=sender, recipient=receiver,
                    control=control, previous=previous)
    except (KeyError, IndexError, StopIteration, TypeError, ValueError) as exc:
        raise ValueError('edi') from exc
