import { useState, type FormEvent } from 'react';
import { Plane, BedDouble, Ticket, Plus, Trash2, Calendar, MapPin } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useTripStore } from '../../store/useTripStore';
import { formatMoney } from '../../core/currency';

export function WalletView() {
  const { session } = useAuthStore();
  const { bundle, addFlight, deleteFlight, addStay, deleteStay, addBooking, deleteBooking } =
    useTripStore();

  const [mode, setMode] = useState<'none' | 'flight' | 'stay' | 'booking'>('none');

  // Flight form
  const [flightNo, setFlightNo] = useState('');
  const [airline, setAirline] = useState('');
  const [depLoc, setDepLoc] = useState('');
  const [arrLoc, setArrLoc] = useState('');
  const [depDate, setDepDate] = useState('');
  const [depTime, setDepTime] = useState('');
  const [arrTime, setArrTime] = useState('');

  // Stay form
  const [stayName, setStayName] = useState('');
  const [stayAddr, setStayAddr] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [stayPrice, setStayPrice] = useState('');

  // Booking form
  const [bookName, setBookName] = useState('');
  const [bookType, setBookType] = useState('租車／門票');
  const [bookDate, setBookDate] = useState('');
  const [bookLoc, setBookLoc] = useState('');
  const [bookPrice, setBookPrice] = useState('');

  if (!bundle) return null;

  const handleAddFlight = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    await addFlight(session, {
      id: crypto.randomUUID(),
      tripId: bundle.tripId,
      flightNo: flightNo.trim().toUpperCase(),
      airline: airline.trim(),
      departureDate: depDate,
      departureTime: depTime,
      departureLocation: depLoc.trim().toUpperCase(),
      arrivalDate: depDate,
      arrivalTime: arrTime,
      arrivalLocation: arrLoc.trim().toUpperCase(),
      duration: '',
      status: 'Confirmed',
      note: '',
    });
    setFlightNo('');
    setAirline('');
    setDepLoc('');
    setArrLoc('');
    setMode('none');
  };

  const handleAddStay = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    await addStay(session, {
      id: crypto.randomUUID(),
      tripId: bundle.tripId,
      name: stayName.trim(),
      address: stayAddr.trim(),
      checkInDate: checkIn,
      checkOutDate: checkOut,
      price: Number(stayPrice) || 0,
      currency: 'HKD',
      note: '',
    });
    setStayName('');
    setStayAddr('');
    setStayPrice('');
    setMode('none');
  };

  const handleAddBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    await addBooking(session, {
      id: crypto.randomUUID(),
      tripId: bundle.tripId,
      name: bookName.trim(),
      bookingType: bookType.trim(),
      location: bookLoc.trim(),
      date: bookDate,
      price: Number(bookPrice) || 0,
      currency: 'JPY',
      confirmationNo: '',
      note: '',
    });
    setBookName('');
    setBookLoc('');
    setBookPrice('');
    setMode('none');
  };

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">票券與住宿錢包</h1>
            <p className="page-subtitle">登機證式航班、飯店 Check-in/Out、租車與餐廳訂位集中管理</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode('flight')}>
              <Plus size={14} /> 航班
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode('stay')}>
              <Plus size={14} /> 住宿
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setMode('booking')}>
              <Plus size={14} /> 租車／票券
            </button>
          </div>
        </div>

        {/* Flights Section */}
        <section style={{ marginBottom: '28px' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem', fontWeight: 700, marginBottom: '12px' }}>
            <Plane size={16} color="var(--accent-primary)" /> 航班登機證 ({bundle.flights.length})
          </h2>
          {bundle.flights.length === 0 ? (
            <div className="surface-card" style={{ color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
              尚未新增航班，點右上角「＋航班」記錄去回程班機（例如 HX692 / HX693）。
            </div>
          ) : (
            <div className="card-grid">
              {bundle.flights.map((f) => (
                <div key={f.id} className="boarding-pass">
                  <div className="boarding-pass-top">
                    <div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--accent-primary)', fontWeight: 700 }}>
                        {f.airline || 'FLIGHT'} · {f.flightNo}
                      </div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: '4px', letterSpacing: '0.02em' }}>
                        {f.departureLocation || 'HKG'} → {f.arrivalLocation || 'CTS'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => session && deleteFlight(session, f.id)}
                      title="刪除航班"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="boarding-pass-bottom">
                    <span>{f.departureDate}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                      {f.departureTime || '--:--'} → {f.arrivalTime || '--:--'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Stays Section */}
        <section style={{ marginBottom: '28px' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem', fontWeight: 700, marginBottom: '12px' }}>
            <BedDouble size={16} color="var(--accent-secondary)" /> 住宿與 Airbnb ({bundle.stays.length})
          </h2>
          {bundle.stays.length === 0 ? (
            <div className="surface-card" style={{ color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
              尚未新增住宿資料，點右上角「＋住宿」記錄 Check-in / Check-out 與地址。
            </div>
          ) : (
            <div className="card-grid">
              {bundle.stays.map((s) => (
                <div key={s.id} className="surface-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{s.name}</div>
                    <button type="button" className="icon-btn" onClick={() => session && deleteStay(session, s.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                  {s.address && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '6px', display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <MapPin size={12} /> {s.address}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', fontSize: '0.78rem', fontFamily: 'var(--font-mono)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={12} /> {s.checkInDate} → {s.checkOutDate}
                    </span>
                    {s.price > 0 && <strong>{formatMoney(s.price, s.currency)}</strong>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Bookings Section */}
        <section>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem', fontWeight: 700, marginBottom: '12px' }}>
            <Ticket size={16} color="var(--gourmet-badge)" /> 租車・門票・餐廳訂位 ({bundle.bookings.length})
          </h2>
          {bundle.bookings.length === 0 ? (
            <div className="surface-card" style={{ color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
              尚未新增租車或票券預訂。
            </div>
          ) : (
            <div className="card-grid">
              {bundle.bookings.map((b) => (
                <div key={b.id} className="surface-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent-primary)' }}>{b.bookingType}</span>
                      <div style={{ fontWeight: 700, fontSize: '0.96rem', marginTop: '2px' }}>{b.name}</div>
                    </div>
                    <button type="button" className="icon-btn" onClick={() => session && deleteBooking(session, b.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    <span>{b.date} {b.location ? `· ${b.location}` : ''}</span>
                    {b.price > 0 && <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(b.price, b.currency)}</strong>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Modals */}
      {mode !== 'none' && (
        <div className="modal-backdrop" onClick={() => setMode('none')}>
          <div className="modal-panel anim-enter" onClick={(e) => e.stopPropagation()}>
            {mode === 'flight' && (
              <form onSubmit={handleAddFlight}>
                <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 400 }}>新增航班</h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-field">
                    <label className="form-label">航班編號</label>
                    <input className="form-input" placeholder="HX692" value={flightNo} onChange={(e) => setFlightNo(e.target.value)} required />
                  </div>
                  <div className="form-field">
                    <label className="form-label">航空公司</label>
                    <input className="form-input" placeholder="香港航空" value={airline} onChange={(e) => setAirline(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-field">
                    <label className="form-label">出發機場</label>
                    <input className="form-input" placeholder="HKG" value={depLoc} onChange={(e) => setDepLoc(e.target.value)} required />
                  </div>
                  <div className="form-field">
                    <label className="form-label">抵達機場</label>
                    <input className="form-input" placeholder="CTS" value={arrLoc} onChange={(e) => setArrLoc(e.target.value)} required />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div className="form-field">
                    <label className="form-label">日期</label>
                    <input type="date" className="form-input" value={depDate} onChange={(e) => setDepDate(e.target.value)} required />
                  </div>
                  <div className="form-field">
                    <label className="form-label">起飛時間</label>
                    <input className="form-input" placeholder="09:15" value={depTime} onChange={(e) => setDepTime(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">抵達時間</label>
                    <input className="form-input" placeholder="15:15" value={arrTime} onChange={(e) => setArrTime(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setMode('none')}>取消</button>
                  <button type="submit" className="btn btn-primary">儲存航班</button>
                </div>
              </form>
            )}

            {mode === 'stay' && (
              <form onSubmit={handleAddStay}>
                <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 400 }}>新增住宿</h2>
                <div className="form-field">
                  <label className="form-label">住宿名稱</label>
                  <input className="form-input" placeholder="札幌市區 Airbnb" value={stayName} onChange={(e) => setStayName(e.target.value)} required />
                </div>
                <div className="form-field">
                  <label className="form-label">地址</label>
                  <input className="form-input" value={stayAddr} onChange={(e) => setStayAddr(e.target.value)} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div className="form-field">
                    <label className="form-label">入住</label>
                    <input type="date" className="form-input" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">退房</label>
                    <input type="date" className="form-input" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">費用 (HKD)</label>
                    <input type="number" className="form-input" value={stayPrice} onChange={(e) => setStayPrice(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setMode('none')}>取消</button>
                  <button type="submit" className="btn btn-primary">儲存住宿</button>
                </div>
              </form>
            )}

            {mode === 'booking' && (
              <form onSubmit={handleAddBooking}>
                <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 400 }}>新增租車／票券</h2>
                <div className="form-field">
                  <label className="form-label">名稱</label>
                  <input className="form-input" placeholder="Toyota Alphard 8人座 4WD 租車" value={bookName} onChange={(e) => setBookName(e.target.value)} required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-field">
                    <label className="form-label">類別</label>
                    <input className="form-input" value={bookType} onChange={(e) => setBookType(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">日期</label>
                    <input type="date" className="form-input" value={bookDate} onChange={(e) => setBookDate(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                  <div className="form-field">
                    <label className="form-label">地點</label>
                    <input className="form-input" value={bookLoc} onChange={(e) => setBookLoc(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">金額 (JPY)</label>
                    <input type="number" className="form-input" value={bookPrice} onChange={(e) => setBookPrice(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setMode('none')}>取消</button>
                  <button type="submit" className="btn btn-primary">儲存預訂</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
