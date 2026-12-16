from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings

from secrets import token_urlsafe

TEST_PASSWORD = token_urlsafe(18)
User = get_user_model()


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class Journey(TestCase):
    def setUp(self):
        self.users = {}
        for role in ('forwarder', 'carrier', 'customs', 'manager'):
            self.users[role] = User.objects.create_user(
                username=role, email=role+'@test.local', role=role, password=TEST_PASSWORD)
        self.user = self.users['forwarder']

    def post(self, path, **data):
        return self.client.post('/api/'+path, data, content_type='application/json')

    def test_entry(self):
        self.assertEqual(self.client.get('/api/state').status_code, 401)
        self.assertEqual(self.post('login', email=self.user.email, password='wrong').status_code, 401)
        self.assertEqual(self.post('login', email=self.user.email, password=TEST_PASSWORD).status_code, 200)
        self.assertEqual(self.client.get('/api/state').json()['user']['role'], 'forwarder')
        self.assertEqual(self.client.get('/api/customs').status_code, 403)
        self.assertEqual(self.post('logout').status_code, 200)
        self.assertEqual(self.client.get('/api/state').status_code, 401)

    def setUpBooking(self):
        self.client.force_login(self.user)
        self.booking = dict(ref='SH-12345678', exporter="صادرات + A?'*:B", importer="North",
                            container='CSQU3054383', equipment='22G1', weight='30480',
                            loading='EGALY', discharge='NLRTM', carrier=self.users['carrier'].pk)

    def send(self):
        self.setUpBooking()
        result = self.post('generate', **self.booking)
        self.assertEqual(result.status_code, 200, result.content)
        self.ship = result.json()
        self.assertEqual(self.post('send', **self.key()).status_code, 200)

    def key(self):
        from .models import Shipment
        return dict(ref=self.ship['ref'], version=Shipment.objects.get(ref=self.ship['ref']).version)

    def test_tc01_delivery(self):
        self.send()
        self.client.force_login(self.users['carrier'])
        s = self.client.get('/api/state').json()['shipments'][0]
        m = s['messages'][0]
        self.assertEqual(m['raw'], self.ship['preview'])
        self.assertEqual(m['kind'], 'IFTMBF')
        for k in ('exporter','importer','loading','discharge','equipment','weight','container','ref'):
            self.assertEqual(m['decoded'][k], self.booking[k])
        self.assertEqual(self.post('send', **self.key()).status_code, 403)

    def test_tc02_invalid(self):
        from .models import Shipment, Message
        self.setUpBooking()
        for k, v in [('container','CSQU3054384'), ('container','XXX'), ('weight','30480.01'),
                     ('weight','-1'), ('weight','0'), ('weight','NaN'), ('weight','0.0001')]:
            for route in ('draft','generate'):
                result = self.post(route, **{**self.booking, k:v})
                self.assertEqual(result.status_code,400)
                self.assertIn(k,result.json()['fields'])
        self.assertFalse(Shipment.objects.exists() or Message.objects.exists())
        self.assertEqual(self.post('draft',ref=self.booking['ref']).status_code,200)
        self.client.force_login(self.users['carrier'])
        self.assertFalse(self.client.get('/api/state').json()['shipments'])

    def step(self, role, route, code=200, **extra):
        self.client.force_login(self.users[role])
        response=self.post(route, **self.key(), **extra)
        self.assertEqual(response.status_code,code,response.content)
        return response.json()

    def to_bill(self):
        self.send()
        self.assertEqual(self.step('carrier','issue',409)['error'],'waitConfirm')
        self.step('carrier','confirm')
        self.step('carrier','issue',409)
        self.step('forwarder','instructions')
        self.step('carrier','issue')
        self.step('forwarder','bill')

    def test_tc03_04_05(self):
        from .models import Shipment
        from datetime import timedelta
        self.to_bill()
        self.step('forwarder','clear',403)
        Shipment.objects.update(bill='',importer='')
        self.assertEqual(set(self.step('carrier','submit',400)['fields']),{'bill','importer'})
        Shipment.objects.update(bill='BL-12345678',importer='North')
        self.step('carrier','submit')
        self.step('customs','review')
        from unittest.mock import patch
        s=Shipment.objects.get()
        end=s.sent_at+timedelta(hours=48)
        Shipment.objects.update(submitted_at=end-timedelta(hours=7))
        with patch('supplychain.workflow.now',return_value=end):
            res=self.step('customs','clear')
        self.assertEqual(res['status'],'cleared')
        self.assertEqual(res['messages'][-1]['decoded']['purpose'],'cleared')
        self.client.force_login(self.users['manager'])
        kpi=self.client.get('/api/state').json()['kpi']
        self.assertEqual((kpi['lead'],kpi['customs'],kpi['accuracy']),(48,7,100))
        self.assertEqual(s.events.last().lead_time_hours,48)
        self.assertEqual([m.kind for m in s.messages.order_by('id')][:4],
                          ['IFTMBF','IFTMBC','IFTMIN','IFTMIN'])

    def test_correction(self):
        self.send()
        from .models import Message
        first=Message.objects.get()
        for method in ('delete','patch','put'):
            self.assertEqual(getattr(self.client,method)('/api/messages/1').status_code,405)
        self.step('forwarder','correct',message=first.pk,weight='22000')
        first.refresh_from_db()
        self.assertEqual(first.raw,self.ship['preview'])
        self.assertEqual(Message.objects.get(replaces=first).shipment.weight,22000)
        self.step('carrier','confirm')
        self.client.force_login(self.user)
        self.assertEqual(self.client.get('/api/state').json()['kpi']['accuracy'],50)


    def test_scope_and_retry(self):
        self.send()
        from .models import Shipment, Message
        s=Shipment.objects.get()
        first=Message.objects.get()
        self.assertEqual(self.post('send',ref=s.ref,version=1).status_code,409)
        self.assertEqual(Message.objects.count(),1)
        for role in ('carrier','forwarder','customs'):
            other=User.objects.create_user(username='other'+role,email=role+'@other.local',role=role)
            self.client.force_login(other)
            for route,pk in [('messages',first.pk),('shipments',s.pk)]:
                self.assertEqual(self.client.get(f'/api/{route}/{pk}').status_code,403)
            self.assertEqual(self.client.get('/api/state').json()['shipments'],[])
            self.assertEqual(self.client.get('/api/users').status_code,403)

    def test_manager(self):
        self.send()
        self.step('manager','confirm')
        self.step('manager','instructions')
        self.step('manager','issue',403)
        self.step('carrier','issue')
        self.step('manager','bill')
        self.step('carrier','submit')
        self.step('manager','track',tracking='arrived')
        self.step('manager','review')
        self.step('manager','clear')
        new=self.post('users',role='customs',email='new@example.org',name='Agent',password=TEST_PASSWORD)
        self.assertEqual(new.status_code,200)
        self.post('users/'+str(new.json()['id']),role='carrier',active=False)
        self.assertFalse(User.objects.get(email='new@example.org').is_active)

    def test_invalid_payload(self):
        from .edi import parse
        from .models import Message, Shipment
        self.setUpBooking()
        ship=self.post('generate',**self.booking).json()
        raw=ship['preview']
        for bad in [raw[:-1],raw.replace('UNT+','UNT+9'),raw.replace('UNZ+1','UNZ+2'),
                    raw.replace('99B','97A'),raw.replace('?+','+'),raw.replace('KGM','LBR'),
                    raw.replace('3054383','3054384'),raw.replace('UNH+1','UNH+7')]:
            with self.assertRaises(ValueError):
                parse(bad)
        self.assertEqual(self.post('send',ref=ship['ref'],version=1,raw=raw[:-1]).status_code,400)
        Shipment.objects.update(preview=raw[:-1])
        self.assertEqual(self.post('send',ref=ship['ref'],version=1).status_code,400)
        self.assertFalse(Message.objects.exists())
        self.assertIsNone(Shipment.objects.get().sent_at)

    def test_seed_round_trip(self):
        from django.core.management import call_command
        from .models import Shipment, Message
        from .workflow import payload
        from .edi import parse, FIELDS
        call_command('seed_demo')
        count=Message.objects.count()
        call_command('seed_demo')
        self.assertEqual(Shipment.objects.count(),6)
        self.assertEqual(Message.objects.count(),count)
        for s in Shipment.objects.all():
            self.assertEqual(s.status,'cleared')
            self.assertEqual(s.messages.count(),7+(s.ref.endswith('3')))
            self.assertEqual({m.kind for m in s.messages.all()},{'IFTMBF','IFTMBC','IFTMIN','IFTSTA'})
            for m in s.messages.all():
                decoded=parse(m.raw)
                for k in (*FIELDS,'ref'):
                    if k=='weight' and hasattr(m,'replacement'):
                        self.assertEqual(decoded[k],'12001')
                    else:
                        self.assertEqual(decoded[k],payload(s)[k])
                self.assertEqual(decoded['recipient'],'U'+str(m.recipient_id))
                self.assertEqual(decoded['sender'],'U'+str(m.sender_id))


    def test_session_and_empty_metrics(self):
        self.assertEqual(self.client.get('/api/session').json(),{'user':None})
        self.client.force_login(self.user)
        kpi=self.client.get('/api/session').json()['kpi']
        self.assertEqual([kpi[k] for k in ('lead','customs','accuracy')],[None]*3)

    def test_scoped_customs_log(self):
        self.to_bill()
        self.step('carrier','submit')
        self.client.force_login(self.users['customs'])
        data=self.client.get('/api/customs').json()
        self.assertNotIn('kpi',data)
        shipment=data['shipments'][0]
        self.assertEqual(shipment['manifest']['bill'],'BL-12345678')
        self.assertEqual([m['kind'] for m in shipment['messages']],['IFTSTA'])
        self.assertEqual(self.client.get('/api/messages/1').status_code,403)
        self.step('customs','clear',409)
        self.step('customs','review')
        self.step('customs','clear')
        self.step('customs','clear',409)

    def test_repeated_round_trips(self):
        from .models import Message, Shipment
        from .edi import parse
        self.setUpBooking()
        self.booking.update(exporter="NILE TRADING",importer="ACME")
        for i in range(10):
            self.booking.update(ref=f'SH-FAST{i:04}',weight=str(1700+i))
            generated=self.post('generate',**self.booking).json()
            self.assertIn("UNB+UNOA:2",generated['preview'])
            self.post('send',ref=generated['ref'],version=1)
        self.client.force_login(self.users['carrier'])
        shipments=self.client.get('/api/state').json()['shipments']
        self.assertEqual(len(shipments),10)
        self.assertEqual(Message.objects.count(), Shipment.objects.count())
        for s in shipments:
            m=s['messages'][0]
            self.assertEqual(m['decoded'],parse(m['raw']))
            self.assertEqual(m['decoded']['ref'],s['ref'])
            self.assertEqual(m['decoded']['weight'],str(1700+int(s['ref'][-4:])))
            self.assertEqual(s['weight'],m['decoded']['weight'])


    def snapshot(self):
        from .models import Shipment, Event, Message
        return [list(model.objects.order_by('id').values()) for model in (Shipment, Event, Message)]

    def test_tracking_is_forward_only_and_atomic(self):
        from .models import Message, Event
        self.send()
        self.step('carrier','track',400,tracking='loaded')
        self.step('carrier','confirm')
        self.step('forwarder','track',403,tracking='loaded')
        stale = self.key()
        self.step('carrier','track',tracking='loaded')
        before = self.snapshot()
        self.assertEqual(self.post('track',**stale,tracking='loaded').status_code,409)
        self.assertEqual(self.step('carrier','track',409,tracking='loaded')['error'],'trackingDuplicate')
        self.assertEqual(before,self.snapshot())
        self.step('forwarder','instructions')
        self.step('manager','track',tracking='departed')
        self.step('carrier','issue')
        self.step('forwarder','bill')
        self.step('carrier','submit')
        before = self.snapshot()
        self.assertEqual(self.step('manager','track',409,tracking='loaded')['error'],'trackingBackward')
        self.step('carrier','track',409,tracking='departed')
        self.assertEqual(before,self.snapshot())
        self.step('carrier','track',tracking='arrived')
        self.step('carrier','track',409,tracking='departed')
        for stage in ('loaded','departed','arrived'):
            self.assertEqual(Event.objects.filter(stage=stage).count(),1)
            self.assertEqual(Message.objects.filter(purpose=stage,kind='IFTSTA').count(),1)

    def test_clearance_locks_tracking_even_with_fresh_version(self):
        self.to_bill()
        self.step('carrier','submit')
        self.step('customs','review')
        stale = self.key()
        self.step('customs','clear')
        self.client.force_login(self.users['manager'])
        kpi = self.client.get('/api/state').json()['kpi']
        before = self.snapshot()
        self.assertEqual(self.post('track',**stale,tracking='loaded').status_code,409)
        for role in ('carrier','manager'):
            for stage in ('loaded','departed','arrived'):
                self.assertEqual(self.step(role,'track',409,tracking=stage)['error'],'trackingClosed')
        self.assertEqual(before,self.snapshot())
        self.assertEqual(self.client.get('/api/state').json()['kpi'],kpi)

    def test_historical_tracking_after_clearance(self):
        from .models import Shipment, Event
        self.to_bill()
        self.step('carrier','submit')
        self.step('customs','review')
        self.step('customs','clear')
        shipment=Shipment.objects.get()
        for stage in ('loaded','arrived'):
            Event.objects.create(shipment=shipment,actor=self.users['carrier'],stage=stage)
        before=self.snapshot()
        for user in self.users.values():
            self.client.force_login(user)
            item=self.client.get('/api/state').json()['shipments'][0]
            self.assertEqual((item['status'],item.get('container_status')),('cleared','cleared'))
            self.assertEqual(item['events'][-1]['stage'],'arrived')
        self.assertEqual(before,self.snapshot())

    def test_weight_input_and_draft_edit(self):
        from .edi import parse
        self.setUpBooking()
        draft=self.post('draft',ref=self.booking['ref'],weight='١٨٥٠٠')
        self.assertEqual(draft.status_code,200)
        self.assertEqual(self.client.get('/api/state').json()['shipments'][0]['weight'],'18500')
        version=draft.json()['version']
        for weight,normalized in [('18500','18500'),('١٨٥٠٠','18500'),('18500.125','18500.125'),
                                  ('١٨٥٠٠٫١٢٥','18500.125'),('٣٠٤٨٠','30480')]:
            for route in ('draft','generate'):
                response=self.post(route,**{**self.booking,'weight':weight},version=version)
                self.assertEqual(response.status_code,200,response.content)
                item=response.json()
                self.assertEqual(item['weight'],normalized)
                version=item['version']
                if route=='generate':
                    self.assertEqual(parse(item['preview'])['weight'],normalized)
                    self.assertIn('KGM:'+normalized+"'",item['preview'])

    def test_weight_limits_and_post_clearance_correction(self):
        from .models import Message
        self.to_bill()
        self.step('carrier','submit')
        self.step('customs','review')
        self.step('customs','clear')
        original=Message.objects.get(kind='IFTMBF')
        before=self.snapshot()
        self.step('forwarder','correct',400,message=original.pk,weight='٣٠٤٨٠')
        for weight in ('0','٠','-1','30481','٣٠٤٨١','30480.001','٣٠٤٨٠٫٠٠١','18500.1234',
                       '١٫٢٣٤٥','text','1..5','١٫٫٢','١٫.٢','٠٫','١٬٠٠٠','١e٣'):
            for route in ('draft','generate'):
                response=self.post(route,**{**self.booking,'ref':'SH-INVALID1','weight':weight})
                self.assertEqual(response.status_code,400,weight)
                self.assertEqual(response.json()['fields']['weight'],'limit')
            self.step('forwarder','correct',400,message=original.pk,weight=weight)
        self.assertEqual(before,self.snapshot())
        result=self.step('forwarder','correct',message=original.pk,weight='١٨٥٠٠٫١٢٥')
        self.assertEqual(result['status'],'cleared')
        self.assertEqual(result['messages'][-1]['decoded']['weight'],'18500.125')
        self.assertEqual(result['messages'][-1]['replaces'],original.pk)
        self.assertEqual(Message.objects.get(pk=original.pk).raw,original.raw)
        self.step('carrier','track',409,tracking='loaded')
