# BusGo – Bus Booking Management System

BusGo is a full-stack bus booking web application that allows users to search for buses, view seat availability, book seats, and manage their reservations.

## Features

- Search buses by source, destination, and travel date.
- View bus schedules and fare details.
- Interactive seat selection with available, booked, and selected states.
- Book seats with passenger details.
- View booking history using passenger email.
- Cancel confirmed bookings.
- Automatic seat availability updates after booking and cancellation.
- PostgreSQL database integration.
- Docker-based application setup.

## Technology Stack

**Frontend**
- React
- JavaScript
- HTML
- CSS
- Axios

**Backend**
- Python
- Django
- Django REST Framework

**Database**
- PostgreSQL

**Tools**
- Docker
- Docker Compose
- Postman
- Git
- GitHub
- VS Code

## Project Architecture

React frontend → Django REST API → PostgreSQL database

Docker Compose manages the frontend, backend, and database services.

## Run the Project

### Prerequisites
- Docker Desktop
- Git

### Start the application

```bash
docker compose up --build -d
```

### Access the application

- Frontend: http://localhost:5173/
- Backend API: http://localhost:8000/
- Django Admin: http://localhost:8000/admin/

### Stop the application

```bash
docker compose down
```

## Main API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/buses/` | List buses |
| GET | `/api/schedules/` | List schedules |
| GET | `/api/schedules/search/` | Search bus schedules |
| GET | `/api/schedules/{id}/seats/` | View seat availability |
| POST | `/api/bookings/` | Create a booking |
| GET | `/api/bookings/passenger/` | View booking history |
| PATCH | `/api/bookings/{id}/cancel/` | Cancel a booking |

## Database

The application uses PostgreSQL to store bus details, schedules, seats, and passenger bookings.

Booking and cancellation operations update seat availability in the database.

## Future Improvements

- User authentication and registration.
- Online payment integration.
- Email booking confirmation.
- Admin dashboard for managing buses and schedules.

## Author

Ballari Rohini