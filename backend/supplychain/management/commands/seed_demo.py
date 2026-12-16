from datetime import timedelta
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.timezone import now
from supplychain.models import Shipment, User
from supplychain.workflow import act
from supplychain.edi import digit

SAMPLES = [
    ('Nile Textiles', 'Meridian BV', 'EGALY', 'NLRTM', 14500, 78, 14),
    ('Delta Foods', 'Levant Trading', 'EGPSD', 'AEJEA', 21000, 56, 9),
    ('سينا للتصدير', 'Blue Coast', 'EGDAM', 'ITGOA', 12000, 95, 22),
    ('Lotus Glass', 'Hanse GmbH', 'EGALY', 'DEHAM', 18200, 84, 16),
    ('Red Sea Mills', 'Gulf Trading', 'EGSOK', 'SAJED', 19400, 42, 6),
    ('Canal Ceramics', 'Atlas SA', 'EGPSD', 'ESBCN', 23300, 65, 11),
]


class Command(BaseCommand):
    help = 'Create local academic demo accounts and six shipments once.'

    def add_arguments(self, parser):
        parser.add_argument('--if-empty', action='store_true',
                            help='Skip setup if any account or shipment already exists.')

    @transaction.atomic
    def handle(self, *args, **options):
        if options['if_empty'] and (User.objects.exists() or Shipment.objects.exists()):
            self.stdout.write('Existing data found. Skipping demo setup.')
            return
        from pathlib import Path
        from secrets import token_urlsafe
        from django.conf import settings
        password = token_urlsafe(18)
        password_file = settings.SQLITE_PATH.parent / '.demo-password'
        if password_file.exists():
            password = password_file.read_text().strip()
        elif not options['if_empty']:
            self.stdout.write('New local demo accounts use this temporary password: ' + password)
        else:
            with password_file.open('x') as handle:
                handle.write(password + '\n')
        users = {}
        for role, name in zip(User.roles, ['Salma Ali','Omar Adel','Mona Amin','Youssef Tarek']):
            email = role+'@port.test'
            user = User.objects.filter(email__iexact=email).first()
            if not user:
                user = User.objects.create_user(username=email, email=email, role=role,
                                                first_name=name, password=password)
            elif user.username != email:
                raise CommandError('Demo email in use. No changes saved.')
            users[role] = user
        created = 0
        for i,(exporter, importer, loading, discharge, weight, lead, customs) in enumerate(SAMPLES,1):
            ref = f'SH-DEMO000{i}'
            if Shipment.objects.filter(ref=ref).exists():
                continue
            if any(u.role!=role or not u.is_active for role,u in users.items()):
                raise CommandError('Demo roles changed. No changes saved.')
            created += 1
            prefix = f'MSCU81000{i}'
            start = now()-timedelta(days=35-4*i)
            s = act(users['forwarder'],'generate',dict(ref=ref, exporter=exporter, importer=importer,
                loading=loading, discharge=discharge, weight=str(weight+(i==3)),
                container=prefix+digit(prefix),equipment='22G1' if i%2 else '42G1',
                carrier=users['carrier'].pk),start-timedelta(minutes=1))
            def step(role, route, hours, **extra):
                nonlocal s
                s = act(users[role],route,dict(ref=ref,version=s.version,**extra),
                        start+timedelta(hours=hours))
            step('forwarder','send',0)
            if i==3:
                step('forwarder','correct',1,message=s.messages.get().pk,weight=str(weight))
            step('carrier','confirm',2)
            step('forwarder','instructions',3)
            step('carrier','issue',5)
            step('forwarder','bill',6)
            step('carrier','submit',lead-customs)
            step('customs','review',lead-customs/2)
            step('customs','clear',lead)
        self.stdout.write(f'Created {created} demo shipments.')
