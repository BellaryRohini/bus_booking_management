
from django.db import models
from django.contrib.auth.models import User


class Bus(models.Model):
    bus_name = models.CharField(max_length=100)
    bus_number = models.CharField(max_length=20, unique=True)
    bus_type = models.CharField(max_length=50)
    total_seats = models.PositiveIntegerField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.bus_name


class BusSchedule(models.Model):
    bus = models.ForeignKey(
        Bus,
        on_delete=models.CASCADE,
        related_name='schedules'
    )
    source = models.CharField(max_length=100)
    destination = models.CharField(max_length=100)
    departure_time = models.DateTimeField()
    arrival_time = models.DateTimeField()
    fare = models.DecimalField(max_digits=8, decimal_places=2)
    available_seats = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.source} to {self.destination}"


class Seat(models.Model):
    bus = models.ForeignKey(
        Bus,
        on_delete=models.CASCADE,
        related_name='seats'
    )
    seat_number = models.CharField(max_length=10)

    class Meta:
        unique_together = ('bus', 'seat_number')

    def __str__(self):
        return f"{self.bus.bus_name} - Seat {self.seat_number}"


class Booking(models.Model):
    CONFIRMED = 'CONFIRMED'
    CANCELLED = 'CANCELLED'

    STATUS_CHOICES = [
        (CONFIRMED, 'Confirmed'),
        (CANCELLED, 'Cancelled'),
    ]

    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='bus_bookings'
    )

    schedule = models.ForeignKey(
        BusSchedule,
        on_delete=models.CASCADE,
        related_name='bookings'
    )
    seat = models.ForeignKey(
        Seat,
        on_delete=models.CASCADE,
        related_name='bookings'
    )
    passenger_name = models.CharField(max_length=100)
    passenger_email = models.EmailField()
    booking_date = models.DateTimeField(auto_now_add=True)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=CONFIRMED
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['schedule', 'seat'],
                condition=models.Q(status='CONFIRMED'),
                name='unique_confirmed_seat_per_schedule'
            )
        ]

    def __str__(self):
        return f"{self.passenger_name} - {self.schedule}"
