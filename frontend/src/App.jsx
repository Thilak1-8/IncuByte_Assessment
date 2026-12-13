import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  MapPin,
  Search,
  Sparkles,
  Ticket,
  X
} from "lucide-react";
import { api, queryString } from "./api.js";

const emptyEvent = {
  eventCode: "",
  name: "",
  venue: "",
  category: "concert",
  date: "",
  ticketPrice: "",
  seatsAvailable: "",
  description: ""
};

const emptyFilters = {
  q: "",
  category: "",
  dateFrom: "",
  dateTo: "",
  minPrice: "",
  maxPrice: ""
};

function dateLabel(date) {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(date));
}

function timeLabel(date) {
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(date));
}

function priceLabel(amount) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);
}

function dateTimeLocalValue(date) {
  if (!date) return "";
  const localDate = new Date(new Date(date).getTime() - new Date(date).getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function App() {
  const [session, setSession] = useState(() => {
    const token = localStorage.getItem("gather-token");
    const user = localStorage.getItem("gather-user");
    if (!token || !user) return null;
    try {
      return { token, user: JSON.parse(user) };
    } catch {
      localStorage.removeItem("gather-token");
      localStorage.removeItem("gather-user");
      return null;
    }
  });
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [view, setView] = useState("events");
  const [authMode, setAuthMode] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [seatsTarget, setSeatsTarget] = useState(null);

  const loadEvents = useCallback(async (nextFilters = {}) => {
    setLoading(true);
    try {
      const query = queryString(nextFilters);
      const data = await api(`/events${query ? `/search?${query}` : ""}`);
      setEvents(data.events);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    if (!session) return;
    try {
      const data = await api("/bookings/me", { token: session.token });
      setBookings(data.bookings);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [session]);

  useEffect(() => { loadEvents(); }, [loadEvents]);
  useEffect(() => { if (view === "bookings") loadBookings(); }, [view, loadBookings]);

  function showMessage(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  }

  function signOut() {
    localStorage.removeItem("gather-token");
    localStorage.removeItem("gather-user");
    setSession(null);
    setView("events");
    showMessage("You have been signed out.");
  }

  async function book(event, tickets) {
    if (!session) {
      setAuthMode("login");
      return;
    }
    try {
      await api(`/events/${event._id}/book`, {
        method: "POST",
        token: session.token,
        body: JSON.stringify({ tickets: Number(tickets) })
      });
      showMessage("Your tickets are confirmed. See you there!");
      await loadEvents();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function cancel(bookingId) {
    try {
      await api(`/bookings/${bookingId}/cancel`, { method: "POST", token: session.token });
      showMessage("Booking cancelled and seats returned.");
      await Promise.all([loadBookings(), loadEvents()]);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function search(event) {
    event.preventDefault();
    await loadEvents(filters);
  }

  function clearFilters() {
    setFilters(emptyFilters);
    loadEvents();
  }

  async function saveEvent(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = Object.fromEntries(form.entries());
    payload.ticketPrice = Number(payload.ticketPrice);
    payload.seatsAvailable = Number(payload.seatsAvailable);
    try {
      await api(editing ? `/events/${editing}` : "/events", {
        method: editing ? "PUT" : "POST",
        token: session.token,
        body: JSON.stringify(payload)
      });
      setEditing(null);
      formElement.reset();
      showMessage(editing ? "Event updated." : "Event created.");
      await loadEvents();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteEvent(eventId) {
    if (!window.confirm("Delete this event? This cannot be undone.")) return;
    try {
      await api(`/events/${eventId}`, { method: "DELETE", token: session.token });
      showMessage("Event deleted.");
      await loadEvents();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function addSeats(eventId, seats) {
    await api(`/events/${eventId}/add-seats`, {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ seats })
    });
    showMessage("Seats added.");
    await loadEvents();
  }

  const isAdmin = session?.user.role === "admin";
  const upcomingBookings = bookings.filter((booking) => booking.status === "confirmed").length;
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="min-h-screen bg-ink text-white">
      <header className="site-header">
        <a className="brand" href="#" onClick={() => setView("events")} aria-label="Gather home">
          <span className="brand-mark"><Sparkles size={17} /></span>gather<span className="brand-dot">.</span>
        </a>
        <nav className="nav-links" aria-label="Main navigation">
          <button className={view === "events" ? "nav-link active" : "nav-link"} onClick={() => setView("events")}>Discover</button>
          {session && <button className={view === "bookings" ? "nav-link active" : "nav-link"} onClick={() => setView("bookings")}>My bookings</button>}
          {isAdmin && <button className={view === "admin" ? "nav-link active" : "nav-link"} onClick={() => { setEditing(null); setView("admin"); }}>Manage events</button>}
        </nav>
        <div className="header-account">
          {session ? (
            <>
              <span className="account-name">{session.user.name}</span>
              <button className="button button-outline button-small" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <button className="nav-link" onClick={() => setAuthMode("login")}>Log in</button>
              <button className="button button-light button-small" onClick={() => setAuthMode("register")}>Create account <ArrowRight size={14} /></button>
            </>
          )}
        </div>
      </header>

      <main>
        {view === "events" && (
          <>
            <section className="hero">
              <div className="hero-content">
                <p className="eyebrow"><span className="live-dot" /> YOUR CITY, YOUR MOMENT</p>
                <h1>Make room<br />for <span>something</span><br /><span>memorable.</span></h1>
                <p className="hero-copy">The best nights don't happen by accident. Find the people, places, and moments worth showing up for.</p>
                <a className="hero-link" href="#events">Explore events <ArrowDownRight size={17} /></a>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
                <div className="hero-sticker"><Sparkles size={19} /><span>GOOD<br />TIMES<br />AHEAD</span></div>
                <div className="hero-glow" />
                <div className="hero-caption">01 / FIND YOUR CROWD</div>
              </div>
              <div className="hero-index">SCROLL TO<br />DISCOVER <ArrowDownRight size={15} /></div>
            </section>

            <section id="events" className="events-section">
              <div className="section-heading">
                <div><p className="eyebrow">THE GOOD STUFF</p><h2>Find your next <span>out.</span></h2></div>
                <p className="section-aside">Curated experiences.<br />Unforgettable stories.</p>
              </div>
              <form className="search-panel" onSubmit={search}>
                <label className="search-field"><Search size={18} /><input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="What are you in the mood for?" /></label>
                <select aria-label="Category" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
                  <option value="">All categories</option><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option><option value="other">Other</option>
                </select>
                <input aria-label="Start date" type="date" title="From date" value={filters.dateFrom} onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })} />
                <input aria-label="End date" type="date" title="To date" value={filters.dateTo} onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })} />
                <input aria-label="Minimum price" type="number" min="0" placeholder="Min ₹" value={filters.minPrice} onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })} />
                <input aria-label="Maximum price" type="number" min="0" placeholder="Max ₹" value={filters.maxPrice} onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })} />
                <button className="button button-accent search-button" type="submit" disabled={loading}>{loading ? "Searching…" : "Find events"} <ArrowRight size={15} /></button>
                {hasFilters && <button className="clear-filters" type="button" onClick={clearFilters}>Clear filters <X size={13} /></button>}
              </form>

              {error && <div className="alert" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button></div>}
              <div className="results-row" aria-live="polite"><span>{loading ? "Finding your next moment…" : `${events.length} ${events.length === 1 ? "event" : "events"} to look forward to`}</span><span className="results-rule" /></div>
              {events.length ? (
                <div className="event-grid" aria-busy={loading}>
                  {events.map((event, index) => <EventCard key={event._id} event={event} index={index} isAdmin={isAdmin} onBook={book} onEdit={() => { setEditing(event._id); setView("admin"); }} onDelete={deleteEvent} onAddSeats={setSeatsTarget} />)}
                </div>
              ) : !loading && <div className="empty-state"><Ticket size={27} /><h3>No events found just yet</h3><p>Try changing your search or check back soon.</p></div>}
            </section>
          </>
        )}

        {view === "bookings" && (
          <section className="page-section">
            <p className="eyebrow">YOUR PLANS, ALL IN ONE PLACE</p><h1 className="page-title">My <span>bookings.</span></h1>
            <p className="page-intro">{upcomingBookings} confirmed {upcomingBookings === 1 ? "booking" : "bookings"} coming up.</p>
            {error && <div className="alert" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button></div>}
            {bookings.length ? <div className="booking-list">{bookings.map((booking) => <BookingCard key={booking._id} booking={booking} onCancel={cancel} />)}</div> : <div className="empty-state"><Ticket size={27} /><h3>Your next great night starts here</h3><p>You haven't booked any events yet.</p><button className="button button-accent" onClick={() => setView("events")}>Discover events <ArrowRight size={15} /></button></div>}
          </section>
        )}

        {view === "admin" && isAdmin && (
          <section className="page-section">
            <p className="eyebrow">THE SHOW MUST GO ON</p><h1 className="page-title">{editing ? "Edit the " : "Put it on the "}<span>{editing ? "details." : "calendar."}</span></h1>
            <p className="page-intro">Create and manage experiences people will remember.</p>
            {error && <div className="alert" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button></div>}
            <form key={editing || "new"} className="admin-form" onSubmit={saveEvent}>
              <label>Event name<input name="name" required defaultValue={events.find((item) => item._id === editing)?.name || ""} placeholder="e.g. An evening with..." /></label>
              <label>Event code<input name="eventCode" required defaultValue={events.find((item) => item._id === editing)?.eventCode || ""} placeholder="EVT-2026-001" /></label>
              <label>Venue<input name="venue" required defaultValue={events.find((item) => item._id === editing)?.venue || ""} placeholder="Venue or location" /></label>
              <label>Category<select name="category" defaultValue={events.find((item) => item._id === editing)?.category || "concert"}><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option><option value="other">Other</option></select></label>
              <label>Date & time<input name="date" type="datetime-local" required defaultValue={dateTimeLocalValue(events.find((item) => item._id === editing)?.date)} /></label>
              <label>Ticket price<input name="ticketPrice" type="number" min="0" step="0.01" required defaultValue={events.find((item) => item._id === editing)?.ticketPrice ?? ""} placeholder="0.00" /></label>
              <label>Available seats<input name="seatsAvailable" type="number" min="0" step="1" required defaultValue={events.find((item) => item._id === editing)?.seatsAvailable ?? ""} placeholder="100" /></label>
              <label className="span-two">Description<textarea name="description" rows="3" defaultValue={events.find((item) => item._id === editing)?.description || ""} placeholder="Tell people what makes this one special." /></label>
              <div className="form-actions"><button className="button button-accent" type="submit">{editing ? "Save changes" : "Create event"} <ArrowRight size={15} /></button>{editing && <button className="button button-outline" type="button" onClick={() => setEditing(null)}>Cancel</button>}</div>
            </form>
            <div className="admin-events"><h2>Upcoming events</h2>{events.map((event) => <div className="admin-event-row" key={event._id}><span><strong>{event.name}</strong><small>{dateLabel(event.date)} · {event.seatsAvailable} seats</small></span><div><button onClick={() => setEditing(event._id)}>Edit</button><button onClick={() => setSeatsTarget(event)}>Add seats</button><button className="danger-text" onClick={() => deleteEvent(event._id)}>Delete</button></div></div>)}</div>
          </section>
        )}
      </main>

      <footer className="site-footer"><a className="brand" href="#" onClick={() => setView("events")}><span className="brand-mark"><Sparkles size={15} /></span>gather<span className="brand-dot">.</span></a><span>Make a little more room for living.</span><span>© {new Date().getFullYear()} GATHER</span></footer>

      {authMode && <AuthModal mode={authMode} onClose={() => setAuthMode(null)} onSuccess={(data) => {
        localStorage.setItem("gather-token", data.token);
        localStorage.setItem("gather-user", JSON.stringify(data.user));
        setSession(data);
        setAuthMode(null);
        showMessage(`Welcome${data.user.name ? `, ${data.user.name}` : ""}!`);
      }} />}
      {seatsTarget && <AddSeatsModal event={seatsTarget} onClose={() => setSeatsTarget(null)} onSave={(seats) => addSeats(seatsTarget._id, seats)} />}
      {notice && <div className="toast" role="status"><Check size={17} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss message"><X size={14} /></button></div>}
    </div>
  );
}

function EventCard({ event, index, isAdmin, onBook, onEdit, onDelete, onAddSeats }) {
  const [tickets, setTickets] = useState(1);
  const [booking, setBooking] = useState(false);
  const started = new Date(event.date) <= new Date();
  const soldOut = event.seatsAvailable < 1;
  const ticketCount = Number(tickets);
  const invalidTicketCount = !Number.isInteger(ticketCount) || ticketCount < 1 || ticketCount > event.seatsAvailable;
  const categoryClass = `category-${event.category}`;
  async function handleBook() {
    setBooking(true);
    try {
      await onBook(event, tickets);
    } finally {
      setBooking(false);
    }
  }
  return (
    <article className={`event-card ${index % 3 === 1 ? "card-offset" : ""}`}>
      <div className={`event-art ${categoryClass}`}><span className="art-code">{event.eventCode}</span><span className="art-category">{event.category}</span><span className="art-number">0{(index % 9) + 1}</span><span className="art-glyph">{event.category === "concert" ? "♫" : event.category === "sports" ? "◉" : event.category === "theatre" ? "✳" : "✦"}</span><span className="art-band" /></div>
      <div className="event-card-body">
        <div className="event-date"><span>{dateLabel(event.date)}</span><span>{timeLabel(event.date)}</span></div>
        <h3>{event.name}</h3><p className="event-venue"><MapPin size={14} />{event.venue}</p>
        {event.description && <p className="event-description">{event.description}</p>}
        <div className="event-card-bottom"><div><strong>{priceLabel(event.ticketPrice)}</strong><small>{event.seatsAvailable} seats left</small></div><div className="book-controls"><input aria-label={`Tickets for ${event.name}`} type="number" min="1" max={event.seatsAvailable} value={tickets} aria-invalid={invalidTicketCount} onChange={(e) => setTickets(e.target.value)} /><button className="book-button" disabled={soldOut || started || invalidTicketCount || booking} onClick={handleBook} aria-label={booking ? `Booking ${event.name}` : `Book tickets for ${event.name}`}>{booking ? <span className="book-loading" /> : <ArrowRight size={18} />}</button></div></div>
        {invalidTicketCount && !soldOut && <p className="booking-hint">Choose 1–{event.seatsAvailable} tickets.</p>}
        {isAdmin && <div className="event-admin-actions"><button onClick={onEdit}>Edit</button><button onClick={() => onAddSeats(event)}>Add seats</button><button className="danger-text" onClick={() => onDelete(event._id)}>Delete</button></div>}
        {(soldOut || started) && <p className="unavailable">{soldOut ? "Sold out" : "Event has started"}</p>}
      </div>
    </article>
  );
}

function BookingCard({ booking, onCancel }) {
  const canCancel = booking.status === "confirmed" && booking.event && new Date(booking.event.date) > new Date();
  return (
    <article className={`booking-card ${booking.status === "cancelled" ? "booking-cancelled" : ""}`}>
      <div className="booking-date-block"><span>{new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(booking.event?.date || booking.bookedAt)).toUpperCase()}</span><strong>{new Intl.DateTimeFormat("en", { day: "2-digit" }).format(new Date(booking.event?.date || booking.bookedAt))}</strong></div>
      <div className="booking-info"><span className="eyebrow">{booking.event?.category || "EVENT"}</span><h3>{booking.event?.name || "Event unavailable"}</h3><p><MapPin size={14} />{booking.event?.venue || "Event details unavailable"} <span className="booking-divider">/</span> <Clock3 size={14} />{booking.event ? timeLabel(booking.event.date) : "—"}</p></div>
      <div className="booking-meta"><strong>{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}</strong><span>{priceLabel(booking.totalPrice)}</span></div>
      <div className="booking-action">{booking.status === "cancelled" ? <span className="status-cancelled">Cancelled</span> : canCancel ? <button className="button button-outline button-small" onClick={() => onCancel(booking._id)}>Cancel booking</button> : <span className="status-confirmed"><Check size={13} /> Confirmed</span>}</div>
    </article>
  );
}

function AuthModal({ mode, onClose, onSuccess }) {
  const [isLogin, setIsLogin] = useState(mode === "login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());
    try {
      const response = await api(`/auth/${isLogin ? "login" : "register"}`, { method: "POST", body: JSON.stringify(data) });
      onSuccess(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button>
        <span className="brand-mark"><Sparkles size={17} /></span><p className="eyebrow">{isLogin ? "WELCOME BACK" : "JOIN THE CROWD"}</p>
        <h2 id="auth-title">{isLogin ? "Good to see you." : "Make it a night."}</h2><p className="modal-copy">{isLogin ? "Log in to pick up where you left off." : "Create an account and find your people."}</p>
        {error && <div className="alert" role="alert">{error}</div>}
        <form onSubmit={submit} className="auth-form">
          {!isLogin && <label>Your name<input name="name" autoComplete="name" required placeholder="How should we call you?" /></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
          <label>Password<input name="password" type="password" autoComplete={isLogin ? "current-password" : "new-password"} minLength={8} required placeholder={isLogin ? "Your password" : "At least 8 characters"} /></label>
          <button className="button button-accent auth-submit" disabled={busy}>{busy ? "One moment…" : isLogin ? "Log in" : "Create account"} <ArrowRight size={15} /></button>
        </form>
        <p className="auth-switch">{isLogin ? "New around here?" : "Already have an account?"} <button onClick={() => { setIsLogin(!isLogin); setError(""); }}>{isLogin ? "Create an account" : "Log in"}</button></p>
      </section>
    </div>
  );
}

function AddSeatsModal({ event, onClose, onSave }) {
  const [seats, setSeats] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function handleKeyDown(keyEvent) {
      if (keyEvent.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  async function submit(event) {
    event.preventDefault();
    const count = Number(seats);
    if (!Number.isInteger(count) || count < 1) {
      setError("Enter a whole number of at least 1.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave(count);
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="auth-modal seat-modal" role="dialog" aria-modal="true" aria-labelledby="seat-modal-title">
        <button className="modal-close" onClick={onClose} aria-label="Close" disabled={busy}><X size={19} /></button>
        <span className="brand-mark"><Ticket size={17} /></span>
        <p className="eyebrow">EVENT INVENTORY</p>
        <h2 id="seat-modal-title">Add seats.</h2>
        <p className="modal-copy">{event.name} · {event.seatsAvailable} seats currently available.</p>
        {error && <div className="alert" role="alert">{error}</div>}
        <form onSubmit={submit} className="auth-form">
          <label>Seats to add<input autoFocus type="number" min="1" step="1" required value={seats} onChange={(inputEvent) => setSeats(inputEvent.target.value)} placeholder="e.g. 50" /></label>
          <div className="modal-actions">
            <button className="button button-outline" type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="button button-accent" type="submit" disabled={busy}>{busy ? "Adding…" : "Add seats"} <ArrowRight size={15} /></button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default App;
