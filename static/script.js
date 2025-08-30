// Global variables
let currentUser = null;
let authToken = null;
let currentPage = 'home';
let currentHotels = [];
let currentFilters = {};

// API Base URLs
const API_BASE = '/api';
const AUTH_API = `${API_BASE}/auth`;
const HOTELS_API = `${API_BASE}/hotels`;

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    checkAuthStatus();
    loadFeaturedHotels();
    loadCities();
});

// Initialize application
function initializeApp() {
    // Set up navigation
    setupNavigation();
    
    // Set up modals
    setupModals();
    
    // Set up forms
    setupForms();
    
    // Set up filters
    setupFilters();
    
    // Set minimum date for booking
    const today = new Date().toISOString().split('T')[0];
    const checkInDate = document.getElementById('check-in-date');
    const checkOutDate = document.getElementById('check-out-date');
    if (checkInDate) checkInDate.min = today;
    if (checkOutDate) checkOutDate.min = today;
}

// Setup event listeners
function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.getAttribute('data-page');
            showPage(page);
        });
    });

    // Mobile navigation toggle
    const navToggle = document.getElementById('nav-toggle');
    const navMenu = document.getElementById('nav-menu');
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
        });
    }

    // Auth buttons
    document.getElementById('login-btn')?.addEventListener('click', () => openModal('login-modal'));
    document.getElementById('signup-btn')?.addEventListener('click', () => openModal('signup-modal'));
    document.getElementById('logout-btn')?.addEventListener('click', logout);

    // Search functionality
    document.getElementById('main-search-btn')?.addEventListener('click', performMainSearch);
    document.getElementById('main-search')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performMainSearch();
    });

    document.getElementById('ai-search-btn')?.addEventListener('click', performAISearch);

    // Filters
    document.getElementById('apply-filters')?.addEventListener('click', applyFilters);
    document.getElementById('clear-filters')?.addEventListener('click', clearFilters);
    document.getElementById('filters-toggle-btn')?.addEventListener('click', toggleFilters);

    // Filter range inputs
    document.getElementById('rating-filter')?.addEventListener('input', updateRatingDisplay);
    document.getElementById('sentiment-filter')?.addEventListener('input', updateSentimentDisplay);

    // Close modals when clicking outside
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            closeModal(e.target.id);
        }
    });
}

// Navigation functions
function setupNavigation() {
    // Show home page by default
    showPage('home');
}

function showPage(pageName) {
    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });

    // Show selected page
    const targetPage = document.getElementById(`${pageName}-page`);
    if (targetPage) {
        targetPage.classList.add('active');
        currentPage = pageName;

        // Update navigation active state
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        document.querySelector(`[data-page="${pageName}"]`)?.classList.add('active');

        // Load page-specific content
        loadPageContent(pageName);
    }
}

function loadPageContent(pageName) {
    switch (pageName) {
        case 'hotels':
            loadHotels();
            break;
        case 'favorites':
            loadFavorites();
            break;
        case 'bookings':
            loadBookings();
            break;
        case 'reviews':
            loadReviews();
            break;
    }
}

// Modal functions
function setupModals() {
    // Modal functionality is handled by event listeners
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

function switchModal(fromModalId, toModalId) {
    closeModal(fromModalId);
    setTimeout(() => openModal(toModalId), 100);
}

// Authentication functions
function setupForms() {
    // Login form
    document.getElementById('login-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        await login(username, password);
    });

    // Signup form
    document.getElementById('signup-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = {
            username: document.getElementById('signup-username').value,
            email: document.getElementById('signup-email').value,
            password: document.getElementById('signup-password').value,
            first_name: document.getElementById('signup-first-name').value,
            last_name: document.getElementById('signup-last-name').value
        };
        await signup(formData);
    });

    // Booking form
    document.getElementById('booking-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const bookingData = {
            hotel_name: document.getElementById('booking-form').dataset.hotelName,
            check_in_date: document.getElementById('check-in-date').value,
            check_out_date: document.getElementById('check-out-date').value,
            guests: document.getElementById('guests').value,
            rooms: document.getElementById('rooms').value
        };
        await createBooking(bookingData);
    });
}

async function login(username, password) {
    try {
        const response = await fetch(`${AUTH_API}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            currentUser = data.user;
            authToken = data.token;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            updateAuthUI();
            closeModal('login-modal');
            showToast('Login successful!', 'success');
        } else {
            showToast(data.message || 'Login failed', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showToast('Login failed. Please try again.', 'error');
    }
}

async function signup(formData) {
    try {
        const response = await fetch(`${AUTH_API}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });

        const data = await response.json();

        if (response.ok) {
            currentUser = data.user;
            authToken = data.token;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            updateAuthUI();
            closeModal('signup-modal');
            showToast('Account created successfully!', 'success');
        } else {
            showToast(data.message || 'Signup failed', 'error');
        }
    } catch (error) {
        console.error('Signup error:', error);
        showToast('Signup failed. Please try again.', 'error');
    }
}

function logout() {
    currentUser = null;
    authToken = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    updateAuthUI();
    showToast('Logged out successfully', 'success');
    showPage('home');
}

function checkAuthStatus() {
    const storedToken = localStorage.getItem('authToken');
    const storedUser = localStorage.getItem('currentUser');
    
    if (storedToken && storedUser) {
        authToken = storedToken;
        currentUser = JSON.parse(storedUser);
        updateAuthUI();
    }
}

function updateAuthUI() {
    const loginBtn = document.getElementById('login-btn');
    const signupBtn = document.getElementById('signup-btn');
    const userMenu = document.getElementById('user-menu');
    const userName = document.getElementById('user-name');

    if (currentUser) {
        loginBtn.style.display = 'none';
        signupBtn.style.display = 'none';
        userMenu.style.display = 'flex';
        userName.textContent = currentUser.username;
    } else {
        loginBtn.style.display = 'block';
        signupBtn.style.display = 'block';
        userMenu.style.display = 'none';
    }
}

// Hotel functions
async function loadFeaturedHotels() {
    try {
        const response = await fetch(`${HOTELS_API}/recommendations?limit=6`);
        const data = await response.json();
        
        if (response.ok) {
            displayHotels(data.hotels, 'featured-hotels-grid');
        }
    } catch (error) {
        console.error('Error loading featured hotels:', error);
    }
}

async function loadHotels(filters = {}) {
    const loading = document.getElementById('hotels-loading');
    const grid = document.getElementById('hotels-grid');
    
    if (loading) loading.style.display = 'block';
    
    try {
        const params = new URLSearchParams(filters);
        const response = await fetch(`${HOTELS_API}/recommendations?${params}`);
        const data = await response.json();
        
        if (response.ok) {
            currentHotels = data.hotels;
            displayHotels(data.hotels, 'hotels-grid');
            updateResultsCount(data.hotels.length);
        } else {
            showToast('Failed to load hotels', 'error');
        }
    } catch (error) {
        console.error('Error loading hotels:', error);
        showToast('Failed to load hotels', 'error');
    } finally {
        if (loading) loading.style.display = 'none';
    }
}

function displayHotels(hotels, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!hotels || hotels.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No hotels found</p></div>';
        return;
    }

    container.innerHTML = hotels.map(hotel => createHotelCard(hotel)).join('');
}

function createHotelCard(hotel) {
    const rating = hotel['reviews.rating'] || hotel.avg_rating || 0;
    const sentiment = hotel.sentiment_score || hotel.avg_sentiment_score || 0;
    const stars = generateStars(rating);
    const sentimentClass = getSentimentClass(sentiment);
    
    return `
        <div class="hotel-card" onclick="showHotelDetails('${hotel.name}')">
            <div class="hotel-image">
                <i class="fas fa-hotel"></i>
            </div>
            <div class="hotel-content">
                <h3 class="hotel-name">${hotel.name}</h3>
                <div class="hotel-location">
                    <i class="fas fa-map-marker-alt"></i>
                    ${hotel.city || 'Unknown'}, ${hotel.country || hotel.province || ''}
                </div>
                <div class="hotel-stats">
                    <div class="hotel-rating">
                        <div class="stars">${stars}</div>
                        <span class="rating-value">${rating.toFixed(1)}</span>
                    </div>
                    <div class="sentiment-score ${sentimentClass}">
                        <i class="fas fa-heart"></i>
                        <span>${(sentiment * 100).toFixed(0)}%</span>
                    </div>
                </div>
                <div class="hotel-actions">
                    <button class="btn-icon" onclick="event.stopPropagation(); toggleFavorite('${hotel.name}')" title="Add to favorites">
                        <i class="fas fa-heart"></i>
                    </button>
                    <button class="btn-icon" onclick="event.stopPropagation(); openBookingModal('${hotel.name}')" title="Book now">
                        <i class="fas fa-calendar-plus"></i>
                    </button>
                </div>
            </div>
        </div>
    `;
}

function generateStars(rating) {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    
    return '★'.repeat(fullStars) + 
           (hasHalfStar ? '☆' : '') + 
           '☆'.repeat(emptyStars);
}

function getSentimentClass(sentiment) {
    if (sentiment >= 0.7) return 'sentiment-positive';
    if (sentiment >= 0.4) return 'sentiment-neutral';
    return 'sentiment-negative';
}

async function showHotelDetails(hotelName) {
    try {
        const response = await fetch(`${HOTELS_API}/hotel/${encodeURIComponent(hotelName)}`);
        const data = await response.json();
        
        if (response.ok) {
            displayHotelDetails(data);
            openModal('hotel-modal');
        } else {
            showToast('Failed to load hotel details', 'error');
        }
    } catch (error) {
        console.error('Error loading hotel details:', error);
        showToast('Failed to load hotel details', 'error');
    }
}

function displayHotelDetails(hotel) {
    document.getElementById('hotel-modal-title').textContent = hotel.name;
    
    const detailsContainer = document.getElementById('hotel-details');
    detailsContainer.innerHTML = `
        <div class="hotel-info">
            <div>
                <h4>Location</h4>
                <p><i class="fas fa-map-marker-alt"></i> ${hotel.address || 'Address not available'}</p>
                <p>${hotel.city}, ${hotel.province || hotel.country}</p>
            </div>
            <div>
                <h4>Rating & Reviews</h4>
                <p><i class="fas fa-star"></i> ${hotel.avg_rating?.toFixed(1) || 'N/A'} / 5.0</p>
                <p><i class="fas fa-comments"></i> ${hotel.total_reviews || 0} reviews</p>
                <p><i class="fas fa-heart"></i> ${(hotel.avg_sentiment_score * 100)?.toFixed(0) || 0}% positive sentiment</p>
            </div>
        </div>
        
        <div class="hotel-description">
            <h4>Categories</h4>
            <p>${hotel.categories || 'Hotel'}</p>
        </div>
        
        ${hotel.sentiment_distribution ? `
        <div class="sentiment-breakdown">
            <h4>Review Sentiment Breakdown</h4>
            <div class="sentiment-stats">
                <div class="sentiment-positive">Positive: ${hotel.sentiment_distribution.positive}</div>
                <div class="sentiment-neutral">Neutral: ${hotel.sentiment_distribution.neutral}</div>
                <div class="sentiment-negative">Negative: ${hotel.sentiment_distribution.negative}</div>
            </div>
        </div>
        ` : ''}
        
        ${hotel.reviews && hotel.reviews.length > 0 ? `
        <div class="recent-reviews">
            <h4>Recent Reviews</h4>
            ${hotel.reviews.slice(0, 3).map(review => `
                <div class="review-card">
                    <div class="review-header">
                        <span class="review-author">${review['reviews.username'] || 'Anonymous'}</span>
                        <span class="review-rating">${'★'.repeat(Math.floor(review['reviews.rating'] || 0))}</span>
                    </div>
                    <p class="review-text">${review['reviews.text'] || 'No review text available'}</p>
                </div>
            `).join('')}
        </div>
        ` : ''}
        
        <div class="hotel-actions">
            <button class="btn-primary" onclick="openBookingModal('${hotel.name}')">
                <i class="fas fa-calendar-plus"></i> Book Now
            </button>
            <button class="btn-secondary" onclick="toggleFavorite('${hotel.name}')">
                <i class="fas fa-heart"></i> Add to Favorites
            </button>
        </div>
    `;
}

// Search functions
async function performMainSearch() {
    const searchInput = document.getElementById('main-search');
    const query = searchInput.value.trim();
    
    if (!query) {
        showToast('Please enter a search query', 'warning');
        return;
    }
    
    // Switch to search page and perform AI search
    showPage('search');
    document.getElementById('ai-search-input').value = query;
    await performAISearch();
}

async function performAISearch() {
    const searchInput = document.getElementById('ai-search-input');
    const query = searchInput.value.trim();
    const resultsContainer = document.getElementById('search-results');
    
    if (!query) {
        showToast('Please enter a search query', 'warning');
        return;
    }
    
    resultsContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Searching with AI...</div>';
    
    try {
        const response = await fetch(`${HOTELS_API}/search`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ prompt: query })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            displaySearchResults(data);
        } else {
            resultsContainer.innerHTML = '<div class="empty-state"><p>Search failed. Please try again.</p></div>';
            showToast(data.message || 'Search failed', 'error');
        }
    } catch (error) {
        console.error('Search error:', error);
        resultsContainer.innerHTML = '<div class="empty-state"><p>Search failed. Please try again.</p></div>';
        showToast('Search failed. Please try again.', 'error');
    }
}

function displaySearchResults(data) {
    const resultsContainer = document.getElementById('search-results');
    
    if (!data.hotels || data.hotels.length === 0) {
        resultsContainer.innerHTML = '<div class="empty-state"><p>No hotels found for your search.</p></div>';
        return;
    }
    
    resultsContainer.innerHTML = `
        <div class="search-summary">
            <h3>Search Results (${data.total_results} hotels found)</h3>
            ${data.search_params ? `
            <div class="search-params">
                <p><strong>AI Analysis:</strong></p>
                ${data.search_params.city ? `<p>City: ${data.search_params.city}</p>` : ''}
                ${data.search_params.travel_purpose ? `<p>Purpose: ${data.search_params.travel_purpose}</p>` : ''}
                ${data.search_params.min_rating ? `<p>Min Rating: ${data.search_params.min_rating}</p>` : ''}
            </div>
            ` : ''}
        </div>
        <div class="hotels-grid">
            ${data.hotels.map(hotel => createHotelCard(hotel)).join('')}
        </div>
    `;
}

// Filter functions
function setupFilters() {
    updateRatingDisplay();
    updateSentimentDisplay();
}

function updateRatingDisplay() {
    const ratingFilter = document.getElementById('rating-filter');
    const ratingValue = document.getElementById('rating-value');
    if (ratingFilter && ratingValue) {
        ratingValue.textContent = ratingFilter.value;
    }
}

function updateSentimentDisplay() {
    const sentimentFilter = document.getElementById('sentiment-filter');
    const sentimentValue = document.getElementById('sentiment-value');
    if (sentimentFilter && sentimentValue) {
        sentimentValue.textContent = sentimentFilter.value;
    }
}

function applyFilters() {
    const filters = {
        city: document.getElementById('city-filter')?.value || '',
        min_rating: document.getElementById('rating-filter')?.value || 0,
        min_sentiment: document.getElementById('sentiment-filter')?.value || 0,
        categories: Array.from(document.querySelectorAll('#filters-sidebar input[type="checkbox"]:checked'))
            .map(cb => cb.value),
        limit: 20
    };
    
    currentFilters = filters;
    loadHotels(filters);
}

function clearFilters() {
    document.getElementById('city-filter').value = '';
    document.getElementById('rating-filter').value = 0;
    document.getElementById('sentiment-filter').value = 0;
    document.querySelectorAll('#filters-sidebar input[type="checkbox"]').forEach(cb => {
        cb.checked = cb.value === 'Hotels';
    });
    
    updateRatingDisplay();
    updateSentimentDisplay();
    
    currentFilters = {};
    loadHotels();
}

function toggleFilters() {
    const sidebar = document.getElementById('filters-sidebar');
    if (sidebar) {
        sidebar.classList.toggle('active');
    }
}

function updateResultsCount(count) {
    const resultsCount = document.getElementById('results-count');
    if (resultsCount) {
        resultsCount.textContent = `${count} hotels found`;
    }
}

// Favorites functions
async function loadFavorites() {
    if (!authToken) {
        showAuthRequired('favorites');
        return;
    }
    
    try {
        const response = await fetch(`${HOTELS_API}/favorites`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        const data = await response.json();
        
        if (response.ok) {
            displayFavorites(data.favorites);
        } else {
            showToast('Failed to load favorites', 'error');
        }
    } catch (error) {
        console.error('Error loading favorites:', error);
        showToast('Failed to load favorites', 'error');
    }
}

function displayFavorites(favorites) {
    const container = document.getElementById('favorites-grid');
    const emptyState = document.getElementById('favorites-empty');
    
    if (!favorites || favorites.length === 0) {
        container.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    container.style.display = 'grid';
    emptyState.style.display = 'none';
    
    container.innerHTML = favorites.map(fav => createFavoriteCard(fav)).join('');
}

function createFavoriteCard(favorite) {
    const hotel = favorite.hotel;
    return `
        <div class="hotel-card">
            <div class="hotel-image">
                <i class="fas fa-hotel"></i>
            </div>
            <div class="hotel-content">
                <h3 class="hotel-name">${hotel.name}</h3>
                <div class="hotel-location">
                    <i class="fas fa-map-marker-alt"></i>
                    ${hotel.city}, ${hotel.country || hotel.province}
                </div>
                <div class="hotel-stats">
                    <div class="hotel-rating">
                        <div class="stars">${generateStars(hotel.avg_rating)}</div>
                        <span class="rating-value">${hotel.avg_rating?.toFixed(1) || 'N/A'}</span>
                    </div>
                </div>
                <div class="hotel-actions">
                    <button class="btn-icon favorited" onclick="removeFavorite(${favorite.id})" title="Remove from favorites">
                        <i class="fas fa-heart"></i>
                    </button>
                    <button class="btn-icon" onclick="openBookingModal('${hotel.name}')" title="Book now">
                        <i class="fas fa-calendar-plus"></i>
                    </button>
                </div>
            </div>
        </div>
    `;
}

async function toggleFavorite(hotelName) {
    if (!authToken) {
        showToast('Please login to add favorites', 'warning');
        openModal('login-modal');
        return;
    }
    
    try {
        const response = await fetch(`${HOTELS_API}/favorites`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ hotel_name: hotelName })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showToast('Added to favorites!', 'success');
        } else if (response.status === 409) {
            showToast('Hotel already in favorites', 'warning');
        } else {
            showToast(data.message || 'Failed to add favorite', 'error');
        }
    } catch (error) {
        console.error('Error toggling favorite:', error);
        showToast('Failed to add favorite', 'error');
    }
}

async function removeFavorite(favoriteId) {
    if (!authToken) return;
    
    try {
        const response = await fetch(`${HOTELS_API}/favorites/${favoriteId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (response.ok) {
            showToast('Removed from favorites', 'success');
            loadFavorites(); // Reload favorites
        } else {
            showToast('Failed to remove favorite', 'error');
        }
    } catch (error) {
        console.error('Error removing favorite:', error);
        showToast('Failed to remove favorite', 'error');
    }
}

// Booking functions
async function loadBookings() {
    if (!authToken) {
        showAuthRequired('bookings');
        return;
    }
    
    try {
        const response = await fetch(`${HOTELS_API}/bookings`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        const data = await response.json();
        
        if (response.ok) {
            displayBookings(data.bookings);
        } else {
            showToast('Failed to load bookings', 'error');
        }
    } catch (error) {
        console.error('Error loading bookings:', error);
        showToast('Failed to load bookings', 'error');
    }
}

function displayBookings(bookings) {
    const container = document.getElementById('bookings-list');
    const emptyState = document.getElementById('bookings-empty');
    
    if (!bookings || bookings.length === 0) {
        container.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    container.style.display = 'block';
    emptyState.style.display = 'none';
    
    container.innerHTML = bookings.map(booking => createBookingCard(booking)).join('');
}

function createBookingCard(booking) {
    const hotel = booking.hotel;
    const checkIn = new Date(booking.check_in_date).toLocaleDateString();
    const checkOut = new Date(booking.check_out_date).toLocaleDateString();
    const statusClass = booking.status === 'confirmed' ? 'success' : 
                       booking.status === 'cancelled' ? 'error' : 'warning';
    
    return `
        <div class="booking-card">
            <div class="booking-header">
                <h3>${hotel.name}</h3>
                <span class="booking-status ${statusClass}">${booking.status.toUpperCase()}</span>
            </div>
            <div class="booking-details">
                <p><i class="fas fa-calendar"></i> ${checkIn} - ${checkOut}</p>
                <p><i class="fas fa-users"></i> ${booking.guests} guests, ${booking.rooms} room(s)</p>
                <p><i class="fas fa-map-marker-alt"></i> ${hotel.city}, ${hotel.country || hotel.province}</p>
                <p><i class="fas fa-confirmation-number"></i> Booking Reference: ${booking.booking_reference}</p>
            </div>
        </div>
    `;
}

function openBookingModal(hotelName) {
    if (!authToken) {
        showToast('Please login to book hotels', 'warning');
        openModal('login-modal');
        return;
    }
    
    const form = document.getElementById('booking-form');
    form.dataset.hotelName = hotelName;
    openModal('booking-modal');
}

async function createBooking(bookingData) {
    if (!authToken) return;
    
    try {
        const response = await fetch(`${HOTELS_API}/bookings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(bookingData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showToast('Booking created successfully!', 'success');
            closeModal('booking-modal');
            if (currentPage === 'bookings') {
                loadBookings();
            }
        } else {
            showToast(data.message || 'Booking failed', 'error');
        }
    } catch (error) {
        console.error('Error creating booking:', error);
        showToast('Booking failed', 'error');
    }
}

// Reviews functions
async function loadReviews() {
    // This would load reviews from the dataset
    // For now, we'll show a placeholder
    const container = document.getElementById('reviews-list');
    container.innerHTML = '<div class="empty-state"><p>Reviews feature coming soon!</p></div>';
}

// Utility functions
async function loadCities() {
    try {
        const response = await fetch(`${HOTELS_API}/cities`);
        const data = await response.json();
        
        if (response.ok) {
            const cityFilter = document.getElementById('city-filter');
            if (cityFilter) {
                cityFilter.innerHTML = '<option value="">All Cities</option>' +
                    data.cities.map(city => `<option value="${city}">${city}</option>`).join('');
            }
        }
    } catch (error) {
        console.error('Error loading cities:', error);
    }
}

function showAuthRequired(feature) {
    const container = document.querySelector(`#${feature}-page .${feature}-content`);
    if (container) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-lock"></i>
                <h3>Login Required</h3>
                <p>Please login to access your ${feature}.</p>
                <button class="btn-primary" onclick="openModal('login-modal')">Login</button>
            </div>
        `;
    }
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    container.appendChild(toast);
    
    // Remove toast after 3 seconds
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// Export functions for global access
window.showPage = showPage;
window.openModal = openModal;
window.closeModal = closeModal;
window.switchModal = switchModal;
window.showHotelDetails = showHotelDetails;
window.toggleFavorite = toggleFavorite;
window.removeFavorite = removeFavorite;
window.openBookingModal = openBookingModal;

