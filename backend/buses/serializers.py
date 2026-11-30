
from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Bus, BusSchedule, Seat, Booking


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'email']
        read_only_fields = ['id', 'username']


class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(required=True)
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        style={'input_type': 'password'}
    )
    confirm_password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'}
    )

    class Meta:
        model = User
        fields = [
            'first_name',
            'last_name',
            'email',
            'password',
            'confirm_password'
        ]

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )
        return value.lower()

    def validate(self, data):
        if data['password'] != data['confirm_password']:
            raise serializers.ValidationError({
                'confirm_password': "Passwords do not match."
            })
        return data

    def create(self, validated_data):
        validated_data.pop('confirm_password')
        email = validated_data['email']

        base_username = email.split('@')[0]
        username = base_username
        counter = 1

        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1

        user = User(
            username=username,
            email=email,
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', '')
        )
        user.set_password(validated_data['password'])
        user.save()

        return user


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'email']
        read_only_fields = ['id', 'username']

    def validate_email(self, value):
        existing = User.objects.filter(
            email__iexact=value
        ).exclude(pk=self.instance.pk)

        if existing.exists():
            raise serializers.ValidationError(
                "This email is already in use."
            )

        return value.lower()


class BusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bus
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

    def validate_total_seats(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Total seats must be greater than zero."
            )
        return value


class BusScheduleSerializer(serializers.ModelSerializer):
    bus_details = BusSerializer(source='bus', read_only=True)

    class Meta:
        model = BusSchedule
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

    def validate(self, data):
        bus = data.get(
            'bus',
            self.instance.bus if self.instance else None
        )

        departure = data.get(
            'departure_time',
            self.instance.departure_time if self.instance else None
        )

        arrival = data.get(
            'arrival_time',
            self.instance.arrival_time if self.instance else None
        )

        fare = data.get(
            'fare',
            self.instance.fare if self.instance else None
        )

        available = data.get(
            'available_seats',
            self.instance.available_seats if self.instance else None
        )

        if departure and arrival and arrival <= departure:
            raise serializers.ValidationError(
                "Arrival time must be after departure time."
            )

        if fare is not None and fare <= 0:
            raise serializers.ValidationError(
                "Fare must be greater than zero."
            )

        if bus and available is not None:
            if available > bus.total_seats:
                raise serializers.ValidationError(
                    "Available seats cannot exceed total bus seats."
                )

        return data


class SeatSerializer(serializers.ModelSerializer):
    class Meta:
        model = Seat
        fields = '__all__'


class BookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking
        fields = '__all__'
        read_only_fields = [
            'id',
            'user',
            'passenger_name',
            'passenger_email',
            'booking_date',
            'status'
        ]

    def validate(self, data):
        schedule = data.get('schedule')
        seat = data.get('seat')

        if schedule and seat:
            if schedule.bus_id != seat.bus_id:
                raise serializers.ValidationError(
                    "This seat does not belong to the selected bus."
                )

            already_booked = Booking.objects.filter(
                schedule=schedule,
                seat=seat,
                status=Booking.CONFIRMED
            ).exists()

            if already_booked:
                raise serializers.ValidationError(
                    "This seat is already booked for this journey."
                )

        return data
