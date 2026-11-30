from django.db import transaction, IntegrityError
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from django.utils.dateparse import parse_date
from django.utils import timezone

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAdminUser
from rest_framework.response import Response
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Bus, BusSchedule, Seat, Booking
from .serializers import (
    UserSerializer,
    RegisterSerializer,
    ProfileSerializer,
    BusSerializer,
    BusScheduleSerializer,
    SeatSerializer,
    BookingSerializer
)


# -------------------------
# AUTHENTICATION
# -------------------------

@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():
        user = serializer.save()
        return Response(
            UserSerializer(user).data,
            status=status.HTTP_201_CREATED
        )

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
def email_login(request):
    email = request.data.get('email', '').strip().lower()
    password = request.data.get('password', '')

    if not email or not password:
        return Response(
            {"error": "Email and password are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        user_record = User.objects.get(email__iexact=email)
    except User.DoesNotExist:
        return Response(
            {"error": "Invalid email or password."},
            status=status.HTTP_401_UNAUTHORIZED
        )

    user = authenticate(
        request,
        username=user_record.username,
        password=password
    )

    if user is None:
        return Response(
            {"error": "Invalid email or password."},
            status=status.HTTP_401_UNAUTHORIZED
        )

    refresh = RefreshToken.for_user(user)

    return Response({
        "refresh": str(refresh),
        "access": str(refresh.access_token),
        "user": UserSerializer(user).data,
    })


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def user_profile(request):
    if request.method == 'GET':
        return Response(ProfileSerializer(request.user).data)

    serializer = ProfileSerializer(
        request.user,
        data=request.data,
        partial=True
    )

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# -------------------------
# BUS MANAGEMENT
# -------------------------

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def bus_list(request):
    if request.method == 'GET':
        buses = Bus.objects.filter(is_active=True)
        return Response(BusSerializer(buses, many=True).data)

    if not request.user.is_authenticated or not request.user.is_staff:
        return Response(
            {"error": "Admin access required."},
            status=status.HTTP_403_FORBIDDEN
        )

    serializer = BusSerializer(data=request.data)

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([AllowAny])
def bus_detail(request, pk):
    try:
        bus = Bus.objects.get(pk=pk)
    except Bus.DoesNotExist:
        return Response(
            {"error": "Bus not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if request.method == 'GET':
        if not bus.is_active and not (
            request.user.is_authenticated and request.user.is_staff
        ):
            return Response(
                {"error": "Bus not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        return Response(BusSerializer(bus).data)

    if not request.user.is_authenticated or not request.user.is_staff:
        return Response(
            {"error": "Admin access required."},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.method == 'DELETE':
        bus.is_active = False
        bus.save(update_fields=['is_active'])
        return Response({"message": "Bus deactivated successfully."})

    serializer = BusSerializer(
        bus,
        data=request.data,
        partial=(request.method == 'PATCH')
    )

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# -------------------------
# SCHEDULE MANAGEMENT
# -------------------------

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def schedule_list(request):
    if request.method == 'GET':
        schedules = BusSchedule.objects.filter(
            bus__is_active=True
        ).select_related('bus').order_by('departure_time')

        return Response(
            BusScheduleSerializer(schedules, many=True).data
        )

    if not request.user.is_authenticated or not request.user.is_staff:
        return Response(
            {"error": "Admin access required."},
            status=status.HTTP_403_FORBIDDEN
        )

    serializer = BusScheduleSerializer(data=request.data)

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([AllowAny])
def schedule_detail(request, pk):
    try:
        schedule = BusSchedule.objects.select_related('bus').get(pk=pk)
    except BusSchedule.DoesNotExist:
        return Response(
            {"error": "Schedule not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if request.method == 'GET':
        if not schedule.bus.is_active and not (
            request.user.is_authenticated and request.user.is_staff
        ):
            return Response(
                {"error": "Schedule not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        return Response(BusScheduleSerializer(schedule).data)

    if not request.user.is_authenticated or not request.user.is_staff:
        return Response(
            {"error": "Admin access required."},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.method == 'DELETE':
        schedule.delete()
        return Response({"message": "Schedule deleted successfully."})

    serializer = BusScheduleSerializer(
        schedule,
        data=request.data,
        partial=(request.method == 'PATCH')
    )

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([AllowAny])
def search_schedules(request):
    source = request.query_params.get('source', '').strip()
    destination = request.query_params.get('destination', '').strip()
    date_value = request.query_params.get('date', '').strip()

    if not source or not destination or not date_value:
        return Response(
            {"error": "Please provide source, destination and date."},
            status=status.HTTP_400_BAD_REQUEST
        )

    date = parse_date(date_value)

    if date is None:
        return Response(
            {"error": "Please provide a valid date in YYYY-MM-DD format."},
            status=status.HTTP_400_BAD_REQUEST
        )

    schedules = BusSchedule.objects.filter(
        source__iexact=source,
        destination__iexact=destination,
        departure_time__date=date,
        bus__is_active=True
    ).select_related('bus').order_by('departure_time')

    return Response(BusScheduleSerializer(schedules, many=True).data)


# -------------------------
# SEAT MANAGEMENT
# -------------------------

@api_view(['GET'])
@permission_classes([AllowAny])
def bus_seats(request, bus_id):
    try:
        bus = Bus.objects.get(pk=bus_id, is_active=True)
    except Bus.DoesNotExist:
        return Response(
            {"error": "Bus not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    seats = Seat.objects.filter(bus=bus).order_by('seat_number')
    return Response(SeatSerializer(seats, many=True).data)


@api_view(['GET'])
@permission_classes([AllowAny])
def schedule_seats(request, schedule_id):
    try:
        schedule = BusSchedule.objects.select_related('bus').get(
            pk=schedule_id,
            bus__is_active=True
        )
    except BusSchedule.DoesNotExist:
        return Response(
            {"error": "Schedule not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    seats = Seat.objects.filter(
        bus=schedule.bus
    ).order_by('seat_number')

    booked_seat_ids = set(
        Booking.objects.filter(
            schedule=schedule,
            status=Booking.CONFIRMED
        ).values_list('seat_id', flat=True)
    )

    return Response([
        {
            "id": seat.id,
            "seat_number": seat.seat_number,
            "is_booked": seat.id in booked_seat_ids
        }
        for seat in seats
    ])


# -------------------------
# BOOKING MANAGEMENT
# -------------------------

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def booking_list(request):
    if request.method == 'GET':
        if request.user.is_staff:
            bookings = Booking.objects.all()
        else:
            bookings = Booking.objects.filter(user=request.user)

        bookings = bookings.select_related(
            'user', 'schedule', 'seat', 'schedule__bus'
        ).order_by('-booking_date')

        return Response(BookingSerializer(bookings, many=True).data)

    serializer = BookingSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        with transaction.atomic():
            schedule = BusSchedule.objects.select_for_update().get(
                pk=serializer.validated_data['schedule'].pk
            )

            if not schedule.bus.is_active:
                return Response(
                    {"error": "This bus is not available."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if schedule.departure_time <= timezone.now():
                return Response(
                    {"error": "This journey has already departed."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if schedule.available_seats <= 0:
                return Response(
                    {"error": "No seats are available for this journey."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            seat = serializer.validated_data['seat']

            if seat.bus_id != schedule.bus_id:
                return Response(
                    {"error": "This seat does not belong to the selected bus."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if Booking.objects.filter(
                schedule=schedule,
                seat=seat,
                status=Booking.CONFIRMED
            ).exists():
                return Response(
                    {"error": "This seat is already booked."},
                    status=status.HTTP_409_CONFLICT
                )

            booking = Booking.objects.create(
                user=request.user,
                schedule=schedule,
                seat=seat,
                passenger_name=(
                    request.user.get_full_name()
                    or request.user.username
                ),
                passenger_email=request.user.email,
            )

            schedule.available_seats -= 1
            schedule.save(update_fields=['available_seats'])

    except IntegrityError:
        return Response(
            {"error": "This seat has already been booked."},
            status=status.HTTP_409_CONFLICT
        )

    return Response(
        BookingSerializer(booking).data,
        status=status.HTTP_201_CREATED
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def booking_detail(request, booking_id):
    try:
        booking = Booking.objects.select_related(
            'schedule', 'seat', 'schedule__bus'
        ).get(pk=booking_id)
    except Booking.DoesNotExist:
        return Response(
            {"error": "Booking not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if not request.user.is_staff and booking.user_id != request.user.id:
        return Response(
            {"error": "You cannot access this booking."},
            status=status.HTTP_403_FORBIDDEN
        )

    return Response(BookingSerializer(booking).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def passenger_bookings(request):
    bookings = Booking.objects.filter(
        user=request.user
    ).select_related(
        'schedule', 'seat', 'schedule__bus'
    ).order_by('-booking_date')

    return Response(BookingSerializer(bookings, many=True).data)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def cancel_booking(request, booking_id):
    try:
        with transaction.atomic():
            booking = Booking.objects.select_for_update().select_related(
                'schedule'
            ).get(pk=booking_id)

            if not request.user.is_staff and booking.user_id != request.user.id:
                return Response(
                    {"error": "You cannot cancel this booking."},
                    status=status.HTTP_403_FORBIDDEN
                )

            if booking.status == Booking.CANCELLED:
                return Response(
                    {"error": "This booking is already cancelled."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            schedule = BusSchedule.objects.select_for_update().get(
                pk=booking.schedule_id
            )

            booking.status = Booking.CANCELLED
            booking.save(update_fields=['status'])

            schedule.available_seats = min(
                schedule.available_seats + 1,
                schedule.bus.total_seats
            )
            schedule.save(update_fields=['available_seats'])

    except Booking.DoesNotExist:
        return Response(
            {"error": "Booking not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    return Response(BookingSerializer(booking).data)