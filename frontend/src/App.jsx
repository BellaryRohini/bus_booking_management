import { useEffect, useRef, useState } from 'react'
import './App.css'
import api from './api'

function App() {
  const [source, setSource] = useState('')
  const [destination, setDestination] = useState('')
  const [date, setDate] = useState('')
  const [buses, setBuses] = useState([])
  const [loading, setLoading] = useState(false)
  const [featuredBuses, setFeaturedBuses] = useState([])
  const [featuredLoading, setFeaturedLoading] = useState(true)
  const [hasSearched, setHasSearched] = useState(false)

  const [selectedSchedule, setSelectedSchedule] = useState(null)
  const [seats, setSeats] = useState([])
  const [selectedSeat, setSelectedSeat] = useState(null)
  const [seatLoading, setSeatLoading] = useState(false)

  const [bookingLoading, setBookingLoading] = useState(false)

  const [currentUser, setCurrentUser] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [showAuth, setShowAuth] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authForm, setAuthForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirm_password: '',
  })

  const [bookingMessage, setBookingMessage] = useState('')
  const [error, setError] = useState('')

  const [bookings, setBookings] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [cancellingId, setCancellingId] = useState(null)

  const resultsRef = useRef(null)

  // Organize seats into rows using seat numbers such as 1A, 1B, 1C, 1D.
  const seatRows = Object.values(
    seats.reduce((rows, seat) => {
      const match = seat.seat_number.match(/^(\d+)([A-Za-z]+)$/)

      if (!match) {
        const rowNumber = seat.seat_number

        if (!rows[rowNumber]) {
          rows[rowNumber] = { rowNumber, seats: [] }
        }

        rows[rowNumber].seats.push(seat)
        return rows
      }

      const rowNumber = match[1]

      if (!rows[rowNumber]) {
        rows[rowNumber] = {
          rowNumber: Number(rowNumber),
          seats: [],
        }
      }

      rows[rowNumber].seats.push({
        ...seat,
        column: match[2].toUpperCase(),
      })

      return rows
    }, {})
  ).sort((a, b) => {
    if (typeof a.rowNumber === 'number' && typeof b.rowNumber === 'number') {
      return a.rowNumber - b.rowNumber
    }

    return String(a.rowNumber).localeCompare(String(b.rowNumber))
  })

  const selectedSeatDetails = seats.find(
    (seat) => seat.id === selectedSeat
  )

  const totalFare = selectedSchedule
    ? Number(selectedSchedule.fare)
    : 0

  // Restore the signed-in user when the page is refreshed.
  useEffect(() => {
    const restoreSession = async () => {
      const accessToken = localStorage.getItem('access_token')

      if (!accessToken) return

      try {
        const response = await api.get('auth/profile/')
        setCurrentUser(response.data)

        const historyResponse = await api.get('bookings/passenger/')
        setBookings(historyResponse.data)
      } catch (error) {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        setCurrentUser(null)
      }
    }

    restoreSession()
  }, [])

  const handleAuthChange = (event) => {
    const { name, value } = event.target

    setAuthForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const handleAuthSubmit = async (event) => {
    event.preventDefault()

    setAuthLoading(true)
    setAuthError('')
    setAuthMessage('')

    try {
      if (authMode === 'register') {
        await api.post('auth/register/', authForm)
        setAuthMessage('Account created. Signing you in...')
      }

      const loginResponse = await api.post('auth/login/', {
        email: authForm.email,
        password: authForm.password,
      })

      localStorage.setItem('access_token', loginResponse.data.access)
      localStorage.setItem('refresh_token', loginResponse.data.refresh)

      const profileResponse = await api.get('auth/profile/')
      setCurrentUser(profileResponse.data)

      const historyResponse = await api.get('bookings/passenger/')
      setBookings(historyResponse.data)

      setShowAuth(false)

      setAuthForm({
        first_name: '',
        last_name: '',
        email: '',
        password: '',
        confirm_password: '',
      })

      setAuthMessage('')

      setBookingMessage(
        authMode === 'register'
          ? 'Your account is ready.'
          : 'You are signed in.'
      )
    } catch (error) {
      const data = error.response?.data

      setAuthError(
        data
          ? JSON.stringify(data)
          : 'Unable to sign in. Please try again.'
      )
    } finally {
      setAuthLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')

    setCurrentUser(null)
    setBookings([])
    setShowAuth(false)
    setBookingMessage('You have been signed out.')
  }

  // Load upcoming schedules automatically when the homepage opens.
  useEffect(() => {
    const loadFeaturedBuses = async () => {
      try {
        const response = await api.get('schedules/')
        const now = new Date()

        const upcomingBuses = response.data
          .filter((bus) => (
            new Date(bus.departure_time) > now &&
            Number(bus.available_seats) > 0
          ))
          .sort((a, b) => (
            new Date(a.departure_time) - new Date(b.departure_time)
          ))

        setFeaturedBuses(upcomingBuses.slice(0, 6))
      } catch (error) {
        setError('Unable to load upcoming buses. Please try again.')
        console.log(error)
      } finally {
        setFeaturedLoading(false)
      }
    }

    loadFeaturedBuses()
  }, [])

  // Refresh the list currently visible: search results or homepage schedules.
  const refreshBusList = async () => {
    if (hasSearched) {
      const response = await api.get('schedules/search/', {
        params: { source, destination, date },
      })

      setBuses(response.data)
      return response.data
    }

    const response = await api.get('schedules/')
    const now = new Date()

    const upcomingBuses = response.data
      .filter((bus) => (
        new Date(bus.departure_time) > now &&
        Number(bus.available_seats) > 0
      ))
      .sort((a, b) => (
        new Date(a.departure_time) - new Date(b.departure_time)
      ))

    setFeaturedBuses(upcomingBuses.slice(0, 6))
    return upcomingBuses
  }

  const searchBuses = async (event) => {
    event.preventDefault()

    setHasSearched(true)
    setLoading(true)
    setError('')
    setBookingMessage('')
    setBuses([])
    setSelectedSchedule(null)
    setSeats([])
    setSelectedSeat(null)

    try {
      const response = await api.get('schedules/search/', {
        params: { source, destination, date },
      })

      setBuses(response.data)

      // Bring the search results into view after the search completes.
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      }, 100)

      if (response.data.length === 0) {
        setError('No buses found for this journey.')
      }
    } catch (error) {
      setError('Unable to search buses. Please try again.')
      console.log(error)
    }

    setLoading(false)
  }

  const chooseSeats = async (schedule) => {
    setSelectedSchedule(schedule)
    setSeats([])
    setSelectedSeat(null)
    setBookingMessage('')
    setSeatLoading(true)
    setError('')

    try {
      const response = await api.get(
        `schedules/${schedule.id}/seats/`
      )

      setSeats(response.data)
    } catch (error) {
      setError('Unable to load seats. Please try again.')
      console.log(error)
    }

    setSeatLoading(false)
  }

  const confirmBooking = async (event) => {
    event.preventDefault()

    if (!currentUser) {
      setShowAuth(true)
      setAuthMode('login')
      setAuthError('Sign in or create an account before booking.')
      return
    }

    if (!selectedSeat || !selectedSchedule) {
      setError('Please select a seat first.')
      return
    }

    setBookingLoading(true)
    setError('')
    setBookingMessage('')

    try {
      const response = await api.post('bookings/', {
        schedule: selectedSchedule.id,
        seat: selectedSeat,
      })

      setBookingMessage(
        `Booking confirmed! Your booking ID is ${response.data.id}.`
      )

      setSelectedSeat(null)

      const seatsResponse = await api.get(
        `schedules/${selectedSchedule.id}/seats/`
      )

      setSeats(seatsResponse.data)

      const refreshedBuses = await refreshBusList()

      setSelectedSchedule(
        refreshedBuses.find((bus) => bus.id === selectedSchedule.id) ||
        selectedSchedule
      )
    } catch (error) {
      if (error.response?.data) {
        setError(JSON.stringify(error.response.data))
      } else {
        setError('Unable to complete booking. Please try again.')
      }

      console.log(error)
    }

    setBookingLoading(false)
  }

  const searchBookings = async (event) => {
    if (event) event.preventDefault()

    if (!currentUser) {
      setShowAuth(true)
      setAuthMode('login')
      setAuthError('Sign in to view your booking history.')
      return
    }

    setHistoryLoading(true)
    setError('')
    setBookings([])

    try {
      const response = await api.get('bookings/passenger/')
      setBookings(response.data)

      setBookingMessage(
        response.data.length === 0
          ? 'You have no bookings yet.'
          : ''
      )
    } catch (error) {
      setError('Unable to retrieve booking history.')
      console.log(error)
    } finally {
      setHistoryLoading(false)
    }
  }

  const cancelBooking = async (bookingId) => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this booking?'
    )

    if (!confirmed) return

    setCancellingId(bookingId)
    setError('')
    setBookingMessage('')

    try {
      await api.patch(`bookings/${bookingId}/cancel/`)

      setBookingMessage(
        `Booking ${bookingId} cancelled successfully.`
      )

      const response = await api.get('bookings/passenger/')
      setBookings(response.data)

      if (selectedSchedule) {
        const seatsResponse = await api.get(
          `schedules/${selectedSchedule.id}/seats/`
        )

        setSeats(seatsResponse.data)

        const refreshedBuses = await refreshBusList()

        setSelectedSchedule(
          refreshedBuses.find((bus) => bus.id === selectedSchedule.id) ||
          selectedSchedule
        )
      }
    } catch (error) {
      if (error.response?.data) {
        setError(JSON.stringify(error.response.data))
      } else {
        setError('Unable to cancel booking.')
      }

      console.log(error)
    }

    setCancellingId(null)
  }

  const renderSeat = (seat) => {
    if (!seat) {
      return <div className="seat-empty" />
    }

    const isSelected = selectedSeat === seat.id

    const seatClass = seat.is_booked
      ? 'booked'
      : isSelected
        ? 'selected'
        : 'available'

    return (
      <button
        key={seat.id}
        type="button"
        disabled={seat.is_booked}
        aria-label={`Seat ${seat.seat_number} ${
          seat.is_booked
            ? 'booked'
            : isSelected
              ? 'selected'
              : 'available'
        }`}
        className={`bus-seat ${seatClass}`}
        onClick={() => setSelectedSeat(seat.id)}
      >
        <span className="seat-number">{seat.seat_number}</span>
      </button>
    )
  }

  return (
    <div className="app">
      <style>{`
        .auth-nav {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .auth-nav button,
        .auth-section button {
          cursor: pointer;
        }

        .auth-section {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(10, 20, 35, .72);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }

        .auth-card {
          position: relative;
          background: #fff;
          border-radius: 16px;
          padding: 30px;
          width: min(460px, 100%);
          max-height: 90vh;
          overflow: auto;
          box-shadow: 0 20px 60px rgba(0, 0, 0, .25);
        }

        .auth-close {
          position: absolute;
          right: 16px;
          top: 12px;
          border: 0;
          background: transparent;
          font-size: 28px;
        }

        .auth-form {
          display: grid;
          gap: 14px;
          margin-top: 20px;
        }

        .auth-form label {
          display: grid;
          gap: 6px;
          font-weight: 600;
        }

        .auth-form input {
          padding: 12px;
          border: 1px solid #d5dbe5;
          border-radius: 8px;
          font: inherit;
        }

        .auth-form button,
        .auth-nav button,
        .auth-switch button {
          padding: 10px 16px;
          border: 0;
          border-radius: 8px;
          background: #f28b36;
          color: #fff;
          font-weight: 600;
        }

        .auth-switch {
          margin-top: 18px;
        }

        .auth-switch button {
          padding: 4px 8px;
        }
      `}</style>

      <nav className="navbar">
        <h2>Bus<span>Go</span></h2>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#bookings">My Bookings</a>
          <a href="#contact">Contact</a>
        </div>

        <div className="auth-nav">
          {currentUser ? (
            <>
              <span>
                Hi, {currentUser.first_name || currentUser.username}
              </span>

              <button type="button" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowAuth(true)
                setAuthMode('login')
              }}
            >
              Login / Register
            </button>
          )}
        </div>
      </nav>

      <section className="hero" id="home">
        <div className="hero-content">
          <p className="tagline">TRAVEL SMART. TRAVEL EASY.</p>

          <h1>Your Journey<br />Starts Here.</h1>

          <p className="description">
            Find and book comfortable bus journeys at affordable prices.
          </p>

          <form className="search-box" onSubmit={searchBuses}>
            <div className="field">
              <label>FROM</label>

              <input
                type="text"
                placeholder="Enter source city"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>TO</label>

              <input
                type="text"
                placeholder="Enter destination city"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>TRAVEL DATE</label>

              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? 'Searching...' : 'Search Buses'}
            </button>
          </form>
        </div>
      </section>

      <section className="results" ref={resultsRef}>
        {error && <p className="error">{error}</p>}

        {bookingMessage && (
          <p className="booking-message">{bookingMessage}</p>
        )}

        {!hasSearched && featuredLoading && (
          <p className="loading-text featured-loading">
            Loading upcoming buses...
          </p>
        )}

        {!hasSearched &&
          !featuredLoading &&
          featuredBuses.length === 0 && (
            <p className="empty-state">
              No upcoming buses are currently available.
            </p>
          )}

        {(hasSearched ? buses : featuredBuses).length > 0 && (
          <>
            <div className="results-heading">
              <h2>
                {hasSearched ? 'Available Buses' : 'Upcoming Buses'}
              </h2>

              {!hasSearched && (
                <p>
                  Explore upcoming journeys and choose your destination.
                </p>
              )}
            </div>

            {(hasSearched ? buses : featuredBuses).map((bus) => (
              <div className="bus-card" key={bus.id}>
                <div className="bus-card-heading">
                  <div>
                    <h3>{bus.bus_details.bus_name}</h3>
                    <p>{bus.bus_details.bus_type}</p>
                  </div>

                  <div className="bus-fare">
                    <span>Starting from</span>
                    <strong>₹{bus.fare}</strong>
                  </div>
                </div>

                <div className="bus-route">
                  <div>
                    <strong>{bus.source}</strong>
                    <span>Departure</span>
                    <p>
                      {new Date(bus.departure_time).toLocaleString()}
                    </p>
                  </div>

                  <div className="route-line">
                    <span>BUS JOURNEY</span>
                    <div />
                  </div>

                  <div>
                    <strong>{bus.destination}</strong>
                    <span>Arrival</span>
                    <p>
                      {new Date(bus.arrival_time).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="bus-card-bottom">
                  <p>{bus.available_seats} seats available</p>

                  <button
                    className="choose-button"
                    onClick={() => chooseSeats(bus)}
                  >
                    Choose Seats
                  </button>
                </div>
              </div>
            ))}
          </>
        )}

        {selectedSchedule && (
          <div className="seat-section">
            <div className="seat-heading">
              <div>
                <p className="section-eyebrow">
                  SELECT YOUR PREFERRED SEAT
                </p>

                <h2>Choose Your Seat</h2>

                <p className="seat-route">
                  {selectedSchedule.source} → {selectedSchedule.destination}
                </p>
              </div>

              <div className="seat-fare">
                <span>Fare per seat</span>
                <strong>₹{selectedSchedule.fare}</strong>
              </div>
            </div>

            {seatLoading ? (
              <p className="loading-text">Loading seats...</p>
            ) : (
              <>
                <div className="seat-layout-container">
                  <div className="bus-layout">
                    <div className="bus-front">
                      <div className="driver-area">
                        <span className="steering-wheel">◉</span>
                        <span>DRIVER</span>
                      </div>

                      <div className="entrance-area">
                        <span>ENTRANCE</span>
                        <span className="entrance-arrow">↓</span>
                      </div>
                    </div>

                    <div className="bus-seat-columns">
                      <div className="window-label left-window">
                        WINDOW
                      </div>

                      <div className="aisle-label">AISLE</div>

                      <div className="window-label right-window">
                        WINDOW
                      </div>
                    </div>

                    <div className="bus-rows">
                      {seatRows.map((row) => {
                        const seatA = row.seats.find(
                          (seat) => seat.column === 'A'
                        )

                        const seatB = row.seats.find(
                          (seat) => seat.column === 'B'
                        )

                        const seatC = row.seats.find(
                          (seat) => seat.column === 'C'
                        )

                        const seatD = row.seats.find(
                          (seat) => seat.column === 'D'
                        )

                        return (
                          <div className="bus-row" key={row.rowNumber}>
                            <span className="row-number">
                              {row.rowNumber}
                            </span>

                            <div className="seat-pair">
                              {renderSeat(seatA)}
                              {renderSeat(seatB)}
                            </div>

                            <div className="aisle-space" />

                            <div className="seat-pair">
                              {renderSeat(seatC)}
                              {renderSeat(seatD)}
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    <div className="bus-back">
                      REAR OF THE BUS
                    </div>
                  </div>

                  <div className="seat-information">
                    <h3>Seat availability</h3>

                    <div className="seat-legend">
                      <div>
                        <span className="legend-seat available-legend" />
                        <span>Available</span>
                      </div>

                      <div>
                        <span className="legend-seat booked-legend" />
                        <span>Booked</span>
                      </div>

                      <div>
                        <span className="legend-seat selected-legend" />
                        <span>Selected</span>
                      </div>
                    </div>

                    <div className="seat-instructions">
                      <p>1. Choose an available seat.</p>
                      <p>2. Check your seat number and fare.</p>
                      <p>3. Enter passenger details to confirm.</p>
                    </div>

                    <div className="selected-seat-card">
                      <span>YOUR SELECTED SEAT</span>

                      <strong>
                        {selectedSeatDetails
                          ? selectedSeatDetails.seat_number
                          : 'No seat selected'}
                      </strong>

                      <div className="fare-summary">
                        <span>Ticket fare</span>

                        <strong>
                          {selectedSeat
                            ? `₹${totalFare.toFixed(2)}`
                            : '₹0.00'}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {selectedSeat && (
                  currentUser ? (
                    <form
                      className="booking-form"
                      onSubmit={confirmBooking}
                    >
                      <h3>Confirm Your Booking</h3>

                      <p className="form-description">
                        Your passenger details are taken from your account.
                      </p>

                      <div className="booking-fields">
                        <div className="field">
                          <label>PASSENGER NAME</label>

                          <input
                            type="text"
                            value={
                              `${currentUser.first_name || ''} ${currentUser.last_name || ''}`.trim() ||
                              currentUser.username
                            }
                            readOnly
                          />
                        </div>

                        <div className="field">
                          <label>EMAIL ADDRESS</label>

                          <input
                            type="email"
                            value={currentUser.email}
                            readOnly
                          />
                        </div>
                      </div>

                      <div className="booking-total">
                        <div>
                          <span>Selected seat</span>
                          <strong>
                            {selectedSeatDetails?.seat_number}
                          </strong>
                        </div>

                        <div>
                          <span>Total amount</span>
                          <strong>₹{totalFare.toFixed(2)}</strong>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="confirm-button"
                        disabled={bookingLoading}
                      >
                        {bookingLoading ? 'Booking...' : 'Confirm Booking'}
                      </button>
                    </form>
                  ) : (
                    <div className="booking-form">
                      <h3>Sign in to continue</h3>

                      <p className="form-description">
                        Create an account or sign in before confirming your seat.
                      </p>

                      <button
                        type="button"
                        className="confirm-button"
                        onClick={() => {
                          setShowAuth(true)
                          setAuthMode('login')
                        }}
                      >
                        Login / Register
                      </button>
                    </div>
                  )
                )}
              </>
            )}
          </div>
        )}
      </section>

      <section className="booking-history" id="bookings">
        <h2>My Bookings</h2>

        {currentUser ? (
          <>
            <p>Bookings for {currentUser.email}</p>

            <button
              type="button"
              onClick={searchBookings}
              disabled={historyLoading}
            >
              {historyLoading ? 'Loading...' : 'Refresh Bookings'}
            </button>
          </>
        ) : (
          <p>Sign in to view and manage your bookings.</p>
        )}

        {bookings.map((booking) => (
          <div className="booking-card" key={booking.id}>
            <h3>Booking #{booking.id}</h3>

            <p>Passenger: {booking.passenger_name}</p>
            <p>Email: {booking.passenger_email}</p>
            <p>Schedule ID: {booking.schedule}</p>
            <p>Seat ID: {booking.seat}</p>

            <p>
              Booking Date: {new Date(booking.booking_date).toLocaleString()}
            </p>

            <p>
              Status: <strong>{booking.status}</strong>
            </p>

            {booking.status === 'CONFIRMED' && (
              <button
                className="cancel-button"
                onClick={() => cancelBooking(booking.id)}
                disabled={cancellingId === booking.id}
              >
                {cancellingId === booking.id
                  ? 'Cancelling...'
                  : 'Cancel Booking'}
              </button>
            )}
          </div>
        ))}
      </section>

      {showAuth && (
        <section className="auth-section">
          <div className="auth-card">
            <button
              type="button"
              className="auth-close"
              onClick={() => setShowAuth(false)}
            >
              ×
            </button>

            <h2>
              {authMode === 'login'
                ? 'Welcome Back'
                : 'Create Your Account'}
            </h2>

            <p>
              {authMode === 'login'
                ? 'Sign in to manage your journeys.'
                : 'Register to book and manage bus tickets.'}
            </p>

            {authError && <p className="error">{authError}</p>}

            {authMessage && (
              <p className="booking-message">{authMessage}</p>
            )}

            <form className="auth-form" onSubmit={handleAuthSubmit}>
              {authMode === 'register' && (
                <>
                  <label>
                    First name

                    <input
                      name="first_name"
                      value={authForm.first_name}
                      onChange={handleAuthChange}
                      required
                    />
                  </label>

                  <label>
                    Last name

                    <input
                      name="last_name"
                      value={authForm.last_name}
                      onChange={handleAuthChange}
                      required
                    />
                  </label>
                </>
              )}

              <label>
                Email address

                <input
                  type="email"
                  name="email"
                  value={authForm.email}
                  onChange={handleAuthChange}
                  required
                />
              </label>

              <label>
                Password

                <input
                  type="password"
                  name="password"
                  value={authForm.password}
                  onChange={handleAuthChange}
                  minLength={8}
                  required
                />
              </label>

              {authMode === 'register' && (
                <label>
                  Confirm password

                  <input
                    type="password"
                    name="confirm_password"
                    value={authForm.confirm_password}
                    onChange={handleAuthChange}
                    minLength={8}
                    required
                  />
                </label>
              )}

              <button type="submit" disabled={authLoading}>
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>

            <p className="auth-switch">
              {authMode === 'login'
                ? 'New to BusGo?'
                : 'Already have an account?'}{' '}

              <button
                type="button"
                onClick={() => {
                  setAuthMode(
                    authMode === 'login' ? 'register' : 'login'
                  )
                  setAuthError('')
                  setAuthMessage('')
                }}
              >
                {authMode === 'login' ? 'Create account' : 'Sign in'}
              </button>
            </p>
          </div>
        </section>
      )}

      <section className="features">
        <h2>Why Choose BusGo?</h2>

        <div className="feature-list">
          <div className="feature">
            <h3>Easy Booking</h3>
            <p>Book your bus tickets in a few simple steps.</p>
          </div>

          <div className="feature">
            <h3>Seat Selection</h3>
            <p>Choose your preferred seat before booking.</p>
          </div>

          <div className="feature">
            <h3>Manage Bookings</h3>
            <p>View and manage your journey bookings easily.</p>
          </div>
        </div>
      </section>

      <footer id="contact">
        © 2026 BusGo. All rights reserved.
      </footer>
    </div>
  )
}

export default App