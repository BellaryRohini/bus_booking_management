
from datetime import datetime, timedelta, time
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from buses.models import Bus, BusSchedule, Seat


class Command(BaseCommand):
    help = "Generate demo buses, seats and schedules"

    BUS_DATA = [
        {
            "name": "Deccan Star Travels",
            "number": "KA03DE2026",
            "routes": [
                ("Bangalore", "Chennai", "06:00", 6, 650),
                ("Bangalore", "Hyderabad", "21:00", 10, 900),
            ],
        },
        {
            "name": "Southern Comfort",
            "number": "KA05SC2026",
            "routes": [
                ("Bangalore", "Mysore", "07:00", 4, 350),
                ("Bangalore", "Coimbatore", "22:00", 7, 600),
            ],
        },
        {
            "name": "CityLink Travels",
            "number": "KA01CL2026",
            "routes": [
                ("Chennai", "Hyderabad", "19:00", 12, 1100),
                ("Chennai", "Coimbatore", "08:00", 8, 700),
            ],
        },
        {
            "name": "Sunrise Express",
            "number": "KA04SE2026",
            "routes": [
                ("Hyderabad", "Vijayawada", "09:00", 5, 450),
                ("Hyderabad", "Bangalore", "20:00", 10, 900),
            ],
        },
        {
            "name": "GreenRoute Coaches",
            "number": "KA02GR2026",
            "routes": [
                ("Bangalore", "Mangalore", "21:30", 8, 750),
                ("Bangalore", "Pune", "18:00", 15, 1400),
            ],
        },
    ]

    def handle(self, *args, **options):
        today = timezone.localdate()

        buses_created = 0
        schedules_created = 0
        seats_created = 0

        for bus_data in self.BUS_DATA:
            bus, created = Bus.objects.get_or_create(
                bus_number=bus_data["number"],
                defaults={
                    "bus_name": bus_data["name"],
                    "bus_type": "AC Seater (2+2)",
                    "total_seats": 40,
                    "is_active": True,
                },
            )

            if created:
                buses_created += 1

            # Create 40 seats: 10 rows with 4 seats each.
            for row in range(1, 11):
                for column in "ABCD":
                    seat_number = f"{row}{column}"

                    _, seat_created = Seat.objects.get_or_create(
                        bus=bus,
                        seat_number=seat_number,
                    )

                    if seat_created:
                        seats_created += 1

            # Generate schedules for the next 14 days.
            for day in range(14):
                travel_date = today + timedelta(days=day)

                for route in bus_data["routes"]:
                    source, destination, departure, hours, fare = route

                    departure_time = time.fromisoformat(departure)

                    departure_datetime = timezone.make_aware(
                        datetime.combine(
                            travel_date,
                            departure_time,
                        )
                    )

                    arrival_datetime = departure_datetime + timedelta(
                        hours=hours
                    )

                    _, schedule_created = BusSchedule.objects.get_or_create(
                        bus=bus,
                        source=source,
                        destination=destination,
                        departure_time=departure_datetime,
                        defaults={
                            "arrival_time": arrival_datetime,
                            "fare": Decimal(str(fare)),
                            "available_seats": bus.total_seats,
                        },
                    )

                    if schedule_created:
                        schedules_created += 1

        self.stdout.write(
            self.style.SUCCESS(
                "Demo data generation completed!"
            )
        )

        self.stdout.write(f"New buses: {buses_created}")
        self.stdout.write(f"New seats: {seats_created}")
        self.stdout.write(f"New schedules: {schedules_created}")

        self.stdout.write(
            f"Total buses: {Bus.objects.count()}"
        )
        self.stdout.write(
            f"Total schedules: {BusSchedule.objects.count()}"
        )
        self.stdout.write(
            f"Total seats: {Seat.objects.count()}"
        )
