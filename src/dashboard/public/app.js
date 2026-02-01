/**
 * Social Growth Dashboard - Frontend Application
 * Fetches and displays social media analytics data
 */

const API_BASE = '/api';

// DOM Elements
const elements = {
    followerCount: document.getElementById('follower-count'),
    followerChange: document.getElementById('follower-change'),
    engagementRate: document.getElementById('engagement-rate'),
    engagementChange: document.getElementById('engagement-change'),
    totalPosts: document.getElementById('total-posts'),
    totalLikes: document.getElementById('total-likes'),
    postsTbody: document.getElementById('posts-tbody'),
    lastUpdated: document.getElementById('last-updated'),
    refreshBtn: document.getElementById('refresh-btn')
};

/**
 * Format large numbers with K/M suffixes
 */
function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toLocaleString();
}

/**
 * Format date string to readable format
 */
function formatDate(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

/**
 * Format change value with +/- prefix
 */
function formatChange(value, isPercentage = false) {
    const prefix = value >= 0 ? '+' : '';
    const suffix = isPercentage ? '%' : '';
    return `${prefix}${value.toFixed(1)}${suffix}`;
}

/**
 * Truncate text to max length
 */
function truncateText(text, maxLength = 50) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

/**
 * Update stats cards with data
 */
function updateStats(stats) {
    // Follower count
    elements.followerCount.textContent = formatNumber(stats.followers);
    elements.followerChange.textContent = formatChange(stats.followerChange);
    elements.followerChange.className = `stat-change ${stats.followerChange >= 0 ? 'positive' : 'negative'}`;

    // Engagement rate
    elements.engagementRate.textContent = stats.engagementRate.toFixed(2) + '%';
    elements.engagementChange.textContent = formatChange(stats.engagementChange, true);
    elements.engagementChange.className = `stat-change ${stats.engagementChange >= 0 ? 'positive' : 'negative'}`;

    // Total posts
    elements.totalPosts.textContent = formatNumber(stats.totalPosts);

    // Total likes
    elements.totalLikes.textContent = formatNumber(stats.totalLikes);
}

/**
 * Render posts table
 */
function renderPostsTable(posts) {
    if (!posts || posts.length === 0) {
        elements.postsTbody.innerHTML = `
            <tr>
                <td colspan="6" class="loading">No posts found</td>
            </tr>
        `;
        return;
    }

    elements.postsTbody.innerHTML = posts.map(post => `
        <tr>
            <td>${formatDate(post.date)}</td>
            <td class="content-preview" title="${post.content}">${truncateText(post.content)}</td>
            <td>${formatNumber(post.likes)}</td>
            <td>${formatNumber(post.comments)}</td>
            <td>${formatNumber(post.shares)}</td>
            <td>${formatNumber(post.reach)}</td>
        </tr>
    `).join('');
}

/**
 * Update last updated timestamp
 */
function updateTimestamp() {
    const now = new Date();
    elements.lastUpdated.textContent = now.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * Fetch dashboard data from API
 */
async function fetchDashboardData() {
    try {
        // Try to fetch from API
        const response = await fetch(`${API_BASE}/dashboard`);
        if (!response.ok) throw new Error('API not available');
        return await response.json();
    } catch (error) {
        console.log('Using mock data (API not available):', error.message);
        // Return mock data for demo/development
        return getMockData();
    }
}

/**
 * Generate mock data for demo purposes
 */
function getMockData() {
    return {
        stats: {
            followers: 24853,
            followerChange: 342,
            engagementRate: 4.72,
            engagementChange: 0.31,
            totalPosts: 156,
            totalLikes: 89420
        },
        posts: [
            {
                date: '2025-01-18',
                content: '🚀 Just launched our new feature! Check it out and let us know what you think...',
                likes: 1243,
                comments: 87,
                shares: 156,
                reach: 15420
            },
            {
                date: '2025-01-17',
                content: 'Behind the scenes look at our team working on the next big update 💪',
                likes: 892,
                comments: 45,
                shares: 78,
                reach: 11230
            },
            {
                date: '2025-01-16',
                content: 'Thank you for 24K followers! Your support means everything to us ❤️',
                likes: 2156,
                comments: 234,
                shares: 312,
                reach: 28540
            },
            {
                date: '2025-01-15',
                content: 'Pro tip: Here are 5 ways to boost your productivity this week...',
                likes: 756,
                comments: 56,
                shares: 145,
                reach: 9870
            },
            {
                date: '2025-01-14',
                content: 'Monday motivation: Every expert was once a beginner. Keep going! 🌟',
                likes: 1089,
                comments: 72,
                shares: 198,
                reach: 13450
            },
            {
                date: '2025-01-13',
                content: 'New blog post: The complete guide to social media growth in 2025',
                likes: 634,
                comments: 38,
                shares: 89,
                reach: 7620
            },
            {
                date: '2025-01-12',
                content: 'Weekend vibes ☀️ What are you working on this weekend?',
                likes: 445,
                comments: 124,
                shares: 23,
                reach: 5430
            }
        ]
    };
}

/**
 * Load and display all dashboard data
 */
async function loadDashboard() {
    // Show loading state
    elements.postsTbody.innerHTML = `
        <tr>
            <td colspan="6" class="loading">Loading data...</td>
        </tr>
    `;

    try {
        const data = await fetchDashboardData();
        updateStats(data.stats);
        renderPostsTable(data.posts);
        updateTimestamp();
    } catch (error) {
        console.error('Failed to load dashboard:', error);
        elements.postsTbody.innerHTML = `
            <tr>
                <td colspan="6" class="loading">Failed to load data. Please try again.</td>
            </tr>
        `;
    }
}

/**
 * Initialize dashboard
 */
function init() {
    // Load initial data
    loadDashboard();

    // Set up refresh button
    elements.refreshBtn.addEventListener('click', () => {
        loadDashboard();
    });

    // Auto-refresh every 5 minutes
    setInterval(loadDashboard, 5 * 60 * 1000);
}

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', init);
