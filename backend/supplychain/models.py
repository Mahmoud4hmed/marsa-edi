from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils.timezone import now


class User(AbstractUser):
    roles = ('forwarder', 'carrier', 'customs', 'manager')
    role = models.CharField(max_length=12, choices=[(r, r) for r in roles])
    email = models.EmailField(unique=True)


class Shipment(models.Model):
    ref = models.CharField(max_length=16, unique=True)
    owner = models.ForeignKey(User, models.PROTECT, related_name='bookings')
    carrier = models.ForeignKey(User, models.PROTECT, related_name='assignments', null=True)
    exporter = models.CharField(max_length=70, blank=True)
    importer = models.CharField(max_length=70, blank=True)
    container = models.CharField(max_length=11, blank=True)
    equipment = models.CharField(max_length=4, blank=True)
    weight = models.DecimalField(max_digits=8, decimal_places=3, null=True)
    loading = models.CharField(max_length=5, blank=True)
    discharge = models.CharField(max_length=5, blank=True)
    status = models.CharField(max_length=24, default='draft')
    version = models.PositiveIntegerField(default=0)
    preview = models.TextField(blank=True)
    confirmation = models.CharField(max_length=20, blank=True)
    bill = models.CharField(max_length=20, blank=True)
    issued_at = models.DateTimeField(null=True)
    manifest = models.JSONField(null=True)
    created_at = models.DateTimeField(default=now)
    sent_at = models.DateTimeField(null=True)
    submitted_at = models.DateTimeField(null=True)
    cleared_at = models.DateTimeField(null=True)


class Message(models.Model):
    shipment = models.ForeignKey(Shipment, models.PROTECT, related_name='messages')
    sender = models.ForeignKey(User, models.PROTECT, related_name='outgoing')
    recipient = models.ForeignKey(User, models.PROTECT, related_name='incoming')
    kind = models.CharField(max_length=6)
    purpose = models.CharField(max_length=24)
    raw = models.TextField()
    sent_at = models.DateTimeField(default=now)
    status = models.CharField(max_length=16, default='accepted')
    replaces = models.OneToOneField('self', models.PROTECT, null=True, related_name='replacement')

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValueError('immutable')
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError('immutable')


class Event(models.Model):
    shipment = models.ForeignKey(Shipment, models.PROTECT, related_name='events')
    actor = models.ForeignKey(User, models.PROTECT)
    stage = models.CharField(max_length=24)
    timestamp = models.DateTimeField(default=now)
    duration_hours = models.FloatField(null=True)
    lead_time_hours = models.FloatField(null=True)
    accurate = models.BooleanField(null=True)
    message = models.OneToOneField(Message, models.PROTECT, null=True)
