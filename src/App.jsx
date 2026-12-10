import { useState, useEffect } from 'react';
import './App.css';
import { supabase } from './supabase';
import Auth from './auth';
import DashboardSelection from './DashboardSelection';
import RenterDashboard from './RenterDashboard';
import OwnerDashboard from './OwnerDashboard';
import UserProfile from './UserProfile';
import Notifications from './Notifications';

const categoryVisuals = {
  Cameras: { icon: '📷', style: 'camera' },
  Bikes: { icon: '🏍️', style: 'bike' },
  Electronics: { icon: '💻', style: 'laptop' },
  Tools: { icon: '🛠️', style: 'tools' },
  'Fashion & Clothing': { icon: '👗', style: 'fashion' },
};

function formatProduct(product) {
  const visuals = categoryVisuals[product.category] || {
    icon: '📦',
    style: 'default-product',
  };

  return {
    id: product.id,
    ownerId: product.owner_id,
    name: product.name,
    category: product.category,
    price: Number(product.price_per_day),
    description: product.description || '',
    imageUrl: product.image_url || '',
    availabilityStatus: product.availability_status || 'available',
    icon: visuals.icon,
    style: visuals.style,
  };
}

const categories = [
  {
    name: 'Cameras',
    icon: '📷',
    description: 'Capture your moments',
  },
  {
    name: 'Bikes',
    icon: '🏍️',
    description: 'Explore without limits',
  },
  {
    name: 'Electronics',
    icon: '💻',
    description: 'Tech when you need it',
  },
  {
    name: 'Tools',
    icon: '🛠️',
    description: 'Build something great',
  },
  {
    name: 'Fashion & Clothing',
    icon: '👗',
    description: 'Wear something special',
  },
];

function getTodayString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T12:00:00`);
  date.setDate(date.getDate() + days);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function getRentalDays(start, end) {
  const startTime = new Date(`${start}T00:00:00Z`).getTime();
  const endTime = new Date(`${end}T00:00:00Z`).getTime();

  return Math.round((endTime - startTime) / (1000 * 60 * 60 * 24));
}

function App() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [reloadProductsCount, setReloadProductsCount] = useState(0);
  const [myListings, setMyListings] = useState([]);
  const [myListingsLoading, setMyListingsLoading] = useState(false);
  const [myListingsError, setMyListingsError] = useState('');
  const [reloadMyListingsCount, setReloadMyListingsCount] = useState(0);
  const [bookingRequests, setBookingRequests] = useState([]);
  const [bookingRequestsLoading, setBookingRequestsLoading] = useState(false);
  const [bookingRequestsError, setBookingRequestsError] = useState('');
  const [reloadBookingRequestsCount, setReloadBookingRequestsCount] =
    useState(0);
  const [bookings, setBookings] = useState([]);
const [bookingsLoading, setBookingsLoading] = useState(false);
const [bookingsError, setBookingsError] = useState('');
const [showAuth, setShowAuth] = useState(false);
const [showAddProduct, setShowAddProduct] = useState(false);
const [editingProduct, setEditingProduct] = useState(null);
const [addProductMessage, setAddProductMessage] = useState('');
const [user, setUser] = useState(null);
const [selectedDashboard, setSelectedDashboard] = useState(null);
const [showUserProfile, setShowUserProfile] = useState(false);
const [startDate, setStartDate] = useState(getTodayString());
const [endDate, setEndDate] = useState(addDays(getTodayString(), 1));
const [bookingConfirmed, setBookingConfirmed] = useState(false);
const [bookingError, setBookingError] = useState('');
const [isBookingLoading, setIsBookingLoading] = useState(false);
const [cancellingBookingId, setCancellingBookingId] = useState(null);
const today = getTodayString();
const rentalDays = getRentalDays(startDate, endDate);
const totalPrice = selectedProduct ? selectedProduct.price * rentalDays : 0;

useEffect(() => {
  let isCancelled = false;
  async function fetchProducts() {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('availability_status', 'available')
      .order('created_at', { ascending: true });
    if (isCancelled) return;
    if (error) {
      console.error('Error fetching products:', error.message);
      setProductsError('Unable to load products right now. Please try again.');
      setProductsLoading(false);
      return;
    }
    setProducts((data || []).map(formatProduct));
    setProductsError('');
    setProductsLoading(false);
  }
  fetchProducts();
  return () => { isCancelled = true; };
}, [reloadProductsCount]);

useEffect(() => {
  async function getUser() {
    const { data } = await supabase.auth.getUser();
    setUser(data.user);
  }
  getUser();
  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    setUser(session?.user ?? null);
    if (session?.user) {
      setShowAuth(false);
    } else {
      setSelectedDashboard(null);
      setShowUserProfile(false);
      setShowAddProduct(false);
      setEditingProduct(null);
    }
  });
  return () => subscription.unsubscribe();
}, []);

useEffect(() => {
  let isCancelled = false;
  async function fetchMyListings() {
    if (!user?.id) {
      setMyListings([]); setMyListingsError(''); setMyListingsLoading(false);
      return;
    }
    setMyListingsLoading(true); setMyListingsError('');
    const { data, error } = await supabase.from('products').select('*')
      .eq('owner_id', user.id).order('created_at', { ascending: false });
    if (isCancelled) return;
    if (error) {
      console.error('Error fetching user listings:', error.message);
      setMyListingsError('Unable to load your listings right now.');
      setMyListingsLoading(false);
      return;
    }
    setMyListings((data || []).map(formatProduct));
    setMyListingsLoading(false);
  }
  fetchMyListings();
  return () => { isCancelled = true; };
}, [user, reloadMyListingsCount]);

useEffect(() => {
  let isCancelled = false;
  async function fetchBookingRequests() {
    if (!user?.id) {
      setBookingRequests([]); setBookingRequestsError(''); setBookingRequestsLoading(false);
      return;
    }
    setBookingRequestsLoading(true); setBookingRequestsError('');
    const { data, error } = await supabase.from('bookings')
      .select('*, products!inner(owner_id)')
      .eq('products.owner_id', user.id).order('created_at', { ascending: false });
    if (isCancelled) return;
    if (error) {
      console.error('Error fetching booking requests:', error.message);
      setBookingRequestsError('Unable to load incoming booking requests right now.');
      setBookingRequestsLoading(false);
      return;
    }
    setBookingRequests((data || []).map((request) => ({
      id: request.id,
      productId: request.product_id ?? null,
      productName: request.product_name,
      startDate: request.start_date,
      endDate: request.end_date,
      rentalDays: getRentalDays(request.start_date, request.end_date),
      status: request.status || 'Pending',
      totalPrice: Number(request.total_price),
    })));
    setBookingRequestsLoading(false);
  }
  fetchBookingRequests();
  return () => { isCancelled = true; };
}, [user, reloadBookingRequestsCount]);

useEffect(() => {
  async function fetchBookings() {
    if (!user) {
      setBookings([]);
      setBookingsLoading(false);
      setBookingsError('');
      return;
    }
    setBookingsLoading(true);
    setBookingsError('');
    setBookings([]);
    const { error: updateError } = await supabase.from('bookings')
      .update({ status: 'Completed' })
      .eq('user_id', user.id).lt('end_date', getTodayString()).eq('status', 'Confirmed');
    if (updateError) console.error('Error updating booking status:', updateError.message);
    const { data, error } = await supabase.from('bookings').select('*')
      .eq('user_id', user.id).order('created_at', { ascending: false });
    if (error) {
      console.error('Error fetching bookings:', error.message);
      setBookingsError('Your rental history could not be loaded. Showing general suggestions instead.');
      setBookingsLoading(false);
      return;
    }
    setBookings((data || []).map((booking) => ({
      id: booking.id,
      productId: booking.product_id ?? null,
      productName: booking.product_name,
      startDate: booking.start_date,
      endDate: booking.end_date,
      rentalDays: getRentalDays(booking.start_date, booking.end_date),
      status: booking.status || 'Confirmed',
      totalPrice: Number(booking.total_price),
    })));
    setBookingsLoading(false);
  }
  fetchBookings();
}, [user]);

function viewProduct(product) {
  setSelectedProduct(product);
  setStartDate(getTodayString());
  setEndDate(addDays(getTodayString(), 1));
  setBookingConfirmed(false);
  setBookingError('');
  setTimeout(() => document.getElementById('product-details')?.scrollIntoView({ behavior: 'smooth' }), 100);
}

function clearSearch() {
  setSearchTerm('');
  setSelectedCategory('All');
  setSelectedProduct(null);
}

function handleProductAdded(insertedProduct) {
  const formattedProduct = formatProduct(insertedProduct);
  setProducts((previous) => [formattedProduct, ...previous]);
  setMyListings((previous) => [formattedProduct, ...previous]);
  clearSearch();
  setShowAddProduct(false);
  setAddProductMessage('"' + formattedProduct.name + '" was added to RentLoop!');
}

function handleListingUpdated(updatedProductRow) {
  const product = formatProduct(updatedProductRow);
  setMyListings((previous) => previous.map((item) => item.id === product.id ? product : item));
  setProducts((previous) => {
    const exists = previous.some((item) => item.id === product.id);
    if (product.availabilityStatus === 'available') {
      return exists ? previous.map((item) => item.id === product.id ? product : item) : [product, ...previous];
    }
    return previous.filter((item) => item.id !== product.id);
  });
  setSelectedProduct((previous) => previous?.id === product.id
    ? (product.availabilityStatus === 'available' ? product : null) : previous);
  setEditingProduct(null);
}

function handleListingDeleted(productId) {
  setMyListings((previous) => previous.filter((item) => item.id !== productId));
  setProducts((previous) => previous.filter((item) => item.id !== productId));
  setBookingRequests((previous) => previous.filter((item) => item.productId !== productId));
  setSelectedProduct((previous) => previous?.id === productId ? null : previous);
  setEditingProduct((previous) => previous?.id === productId ? null : previous);
}

function handleBookingRequestUpdated(row) {
  const status = row.status || 'Confirmed';
  setBookingRequests((previous) => previous.map((item) => item.id === row.id ? { ...item, status } : item));
  setBookings((previous) => previous.map((item) => item.id === row.id ? { ...item, status } : item));
}

async function handleRequestBooking() {
    if (isBookingLoading) return;
    if (!startDate || !endDate) {
      setBookingError('Please select both rental dates.');
      setBookingConfirmed(false);
      return;
    }
    if (startDate < today) {
      setBookingError('The start date cannot be in the past.');
      setBookingConfirmed(false);
      return;
    }
    if (endDate <= startDate) {
      setBookingError('The return date must be after the start date.');
      setBookingConfirmed(false);
      return;
    }
    if (!user?.id) {
      setBookingError('Please log in before booking.');
      setBookingConfirmed(false);
      setShowAuth(true);
      return;
    }
    setBookingError('');
    setIsBookingLoading(true);
    try {
      const { data: row, error } = await supabase.from('bookings').insert({
        user_id: user.id, product_id: selectedProduct.id, product_name: selectedProduct.name,
        start_date: startDate, end_date: endDate, total_price: totalPrice, status: 'Pending',
      }).select().single();
      if (error || !row) {
        setBookingError(error?.code === '23P01'
          ? 'Sorry, this product is already booked for some or all of these dates. Please choose different dates.'
          : error?.message || 'Booking could not be saved. Please try again.');
        setBookingConfirmed(false);
        return;
      }
      const booking = {
        id: row.id, productId: row.product_id ?? null, productName: row.product_name,
        startDate: row.start_date, endDate: row.end_date,
        rentalDays: getRentalDays(row.start_date, row.end_date),
        status: row.status || 'Pending', totalPrice: Number(row.total_price),
      };
      setBookings((previous) => [...previous, booking]);
      if (selectedProduct.ownerId === user.id) setBookingRequests((previous) => [booking, ...previous]);
      setBookingConfirmed(true);
    } finally {
      setIsBookingLoading(false);
    }
  }

  async function handleCancelBooking(booking) {
    if (!user?.id || cancellingBookingId !== null ||
        !['pending', 'confirmed'].includes((booking.status || '').toLowerCase())) return;
    if (!window.confirm('Are you sure you want to cancel your booking for ' + booking.productName + '?')) return;
    setCancellingBookingId(booking.id);
    try {
      const { data: row, error } = await supabase.from('bookings')
        .update({ status: 'Cancelled' }).eq('id', booking.id).eq('user_id', user.id)
        .select().maybeSingle();
      if (error || !row) {
        alert(error?.message || 'Booking could not be cancelled. Please refresh and try again.');
        return;
      }
      const status = row.status || 'Cancelled';
      setBookings((items) => items.map((item) => item.id === booking.id ? { ...item, status } : item));
      setBookingRequests((items) => items.map((item) => item.id === booking.id ? { ...item, status } : item));
    } finally {
      setCancellingBookingId(null);
    }
  }

  function returnToDashboardSelection() {
    setShowAddProduct(false);
    setEditingProduct(null);
    setSelectedDashboard(null);
  }

  function handleStartDateChange(event) {
    const value = event.target.value;
    setStartDate(value);
    setBookingConfirmed(false);
    setBookingError('');
    if (value && endDate <= value) setEndDate(addDays(value, 1));
  }

  function handleEndDateChange(event) {
    setEndDate(event.target.value);
    setBookingConfirmed(false);
    setBookingError('');
  }

  return (
    <div className="app">
      {showAuth && <Auth onClose={() => setShowAuth(false)} />}
      <nav className="navbar">
        <h1 className="logo">RentLoop<span>.</span></h1>
        <div className="nav-links">
          {user && selectedDashboard === 'renter' && <>
            <a href="#home">Home</a><a href="#explore">Explore</a><a href="#products">Products</a><a href="#rental-assistant">Assistant</a><a href="#booking-history">My Bookings</a><a href="#profile" onClick={(event) => { event.preventDefault(); setShowUserProfile(true); }}>Profile</a>
          </>}
          {user && selectedDashboard === 'owner' && <>
            <a href="#my-listings">My Listings</a><a href="#booking-requests">Incoming Requests</a><a href="#profile" onClick={(event) => { event.preventDefault(); setShowUserProfile(true); }}>Profile</a>
          </>}
          {user && selectedDashboard && (
            <Notifications
              key={`${user.id}-${selectedDashboard}`}
              userId={user.id}
              dashboardKey={selectedDashboard}
            />
          )}
          {!user && <>
            <a href="#home">Home</a><a href="#explore">Explore</a><a href="#products">Products</a><a href="#how-it-works">How It Works</a>
          </>}
        </div>
        <div className="nav-actions">
          {user ? <>
            {selectedDashboard && <button type="button" className="dashboard-switch-btn" onClick={returnToDashboardSelection}>Switch Dashboard</button>}
            <span className="nav-user-email" title={user.email}>{user.email}</span>
            <button type="button" className="login-btn" onClick={async () => {
              await supabase.auth.signOut();
              setSelectedDashboard(null);
            }}>Logout</button>
          </> : <button type="button" className="login-btn" onClick={() => setShowAuth(true)}>Login / Register</button>}
        </div>
      </nav>

      {user && !selectedDashboard && <DashboardSelection user={user} onSelectDashboard={setSelectedDashboard} />}
      {(!user || selectedDashboard === 'renter') && (
        <RenterDashboard
          user={user} onLogin={() => setShowAuth(true)}
          categories={categories}
          searchTerm={searchTerm} onSearchChange={setSearchTerm}
          selectedCategory={selectedCategory} onCategoryChange={setSelectedCategory}
          products={products} loading={productsLoading} error={productsError}
          onRetryProducts={() => {
            setProductsError(''); setProductsLoading(true);
            setReloadProductsCount((count) => count + 1);
          }}
          selectedProduct={selectedProduct} onViewProduct={viewProduct} onClearSearch={clearSearch}
          startDate={startDate} endDate={endDate} today={today}
          earliestReturnDate={startDate ? addDays(startDate, 1) : addDays(today, 1)}
          rentalDays={rentalDays} totalPrice={totalPrice}
          bookingConfirmed={bookingConfirmed} bookingError={bookingError}
          isBookingLoading={isBookingLoading}
          onStartDateChange={handleStartDateChange} onEndDateChange={handleEndDateChange}
          onRequestBooking={handleRequestBooking}
          onCloseProduct={() => {
            setSelectedProduct(null); setBookingConfirmed(false);
            document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
          }}
          bookings={bookings} bookingsLoading={bookingsLoading} bookingsError={bookingsError}
          cancellingBookingId={cancellingBookingId}
          onCancelBooking={handleCancelBooking} showBookingHistory={Boolean(user)}
        />
      )}
      {user && selectedDashboard === 'owner' && (
        <OwnerDashboard
          user={user} categories={categories.map((category) => category.name)}
          showAddProduct={showAddProduct} onCloseAddProduct={() => setShowAddProduct(false)}
          addProductMessage={addProductMessage}
          onDismissAddProductMessage={() => setAddProductMessage('')}
          onProductAdded={handleProductAdded}
          editingProduct={editingProduct} onCloseEditProduct={() => setEditingProduct(null)}
          onProductUpdated={handleListingUpdated}
          listings={myListings} listingsLoading={myListingsLoading} listingsError={myListingsError}
          onRetryListings={() => setReloadMyListingsCount((count) => count + 1)}
          onOpenAddProduct={() => { setAddProductMessage(''); setShowAddProduct(true); }}
          onEditProduct={setEditingProduct} onListingUpdated={handleListingUpdated}
          onListingDeleted={handleListingDeleted}
          requests={bookingRequests} requestsLoading={bookingRequestsLoading}
          requestsError={bookingRequestsError} ownedProductIds={myListings.map((item) => item.id)}
          onRetryRequests={() => setReloadBookingRequestsCount((count) => count + 1)}
          onRequestUpdated={handleBookingRequestUpdated}
        />
      )}
      {user && showUserProfile && (
        <UserProfile key={user.id} user={user} onClose={() => setShowUserProfile(false)} />
      )}
    </div>
  );
}

export default App;
