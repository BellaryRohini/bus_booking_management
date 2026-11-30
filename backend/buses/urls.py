
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    path('auth/register/', views.register, name='register'),
    path('auth/login/', views.email_login, name='email-login'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/profile/', views.user_profile, name='user-profile'),

    path('buses/', views.bus_list, name='bus-list'),
    path('buses/<int:pk>/', views.bus_detail, name='bus-detail'),

    path('schedules/', views.schedule_list, name='schedule-list'),
    path('schedules/search/', views.search_schedules, name='search-schedules'),
    path('schedules/<int:schedule_id>/seats/', views.schedule_seats, name='schedule-seats'),
    path('schedules/<int:pk>/', views.schedule_detail, name='schedule-detail'),
    path('buses/<int:bus_id>/seats/', views.bus_seats, name='bus-seats'),

    path('bookings/', views.booking_list, name='booking-list'),
    path('bookings/passenger/', views.passenger_bookings, name='passenger-bookings'),
    path('bookings/<int:booking_id>/', views.booking_detail, name='booking-detail'),
    path('bookings/<int:booking_id>/cancel/', views.cancel_booking, name='cancel-booking'),
]
