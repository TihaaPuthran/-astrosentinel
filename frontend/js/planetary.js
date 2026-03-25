/**
 * Planetary Operations & Deep Space Monitoring
 * Premium UI/UX Edition
 */

class PlanetaryOps {
    constructor() {
        // Dynamically determine backend host (assumes backend runs on same host at port 5000)
        const apiHost = window.location.hostname;
        this.apiBase = `http://${apiHost}:5000/api`;

        this.epicImages = [];
        this.currentEpicIndex = 0;
        this.epicInterval = null;

        this.init();
    }

    init() {
        console.log('[PlanetaryOps] Initializing...');
        this.fetchApod();
        this.fetchEpic();
        this.fetchNeo();
        this.fetchMars();

        // Event listeners
        document.getElementById('epic-prev')?.addEventListener('click', () => this.rotateEpic(-1));
        document.getElementById('epic-next')?.addEventListener('click', () => this.rotateEpic(1));
        document.getElementById('mars-rover-toggle')?.addEventListener('click', () => this.toggleMarsView());
        document.getElementById('apod-hd-btn')?.addEventListener('click', () => this.openHdImage());
    }

    /**
     * Astronomy Picture of the Day
     */
    async fetchApod() {
        try {
            const response = await fetch(`${this.apiBase}/apod`);
            const data = await response.json();

            if (data.success && data.data) {
                this.renderApod(data.data);
            } else {
                throw new Error(data.error || 'Failed to fetch APOD');
            }
        } catch (error) {
            console.error('APOD Error:', error);
            document.getElementById('apod-title').textContent = 'System Offline';
            document.getElementById('apod-text').innerHTML = '<span style="color:var(--risk-high)">Unable to establish connection with NASA APOD service.</span>';
        }
    }

    renderApod(data) {
        const container = document.getElementById('apod-image-container');
        const title = document.getElementById('apod-title');
        const text = document.getElementById('apod-text');
        const date = document.getElementById('apod-date');
        const hdBtn = document.getElementById('apod-hd-btn');

        title.textContent = data.title;
        text.textContent = data.explanation;
        date.textContent = data.date;

        // Handle media type
        if (data.media_type === 'video') {
            container.innerHTML = `
                <iframe src="${data.url}" 
                        frameborder="0" 
                        allow="autoplay; encrypted-media" 
                        allowfullscreen 
                        style="width:100%; height:100%;">
                </iframe>`;
            hdBtn.style.display = 'none';
        } else {
            container.innerHTML = `<img src="${data.url}" alt="${data.title}" loading="lazy">`;
            if (data.hdurl) {
                hdBtn.style.display = 'block';
                hdBtn.onclick = () => window.open(data.hdurl, '_blank');
            }
        }
    }

    /**
     * EPIC Earth Imagery -- always shows real imagery, using archive as fallback
     */
    async fetchEpic() {
        try {
            console.log('[PlanetaryOps] Fetching EPIC data...');
            const response = await fetch(`${this.apiBase}/epic`);
            const data = await response.json();
            console.log('[PlanetaryOps] EPIC response:', data.success, 'images:', data.images?.length);
            if (data.success && data.images && data.images.length > 0) {
                this.epicImages = data.images;
                this.currentEpicIndex = 0;
                this.renderEpicFrame(0);
                this.startEpicRotation();
                return;
            }
        } catch (error) {
            console.warn('[EPIC] Live feed unavailable, loading archive imagery', error);
        }
        this._loadEpicFallback();
    }

    /** Curated real NASA EPIC archive images used when live API is down */
    _loadEpicFallback() {
        console.log('[PlanetaryOps] Loading EPIC fallback archive images...');
        const archive = [
            { image_url: 'https://epic.gsfc.nasa.gov/archive/natural/2024/07/04/jpg/epic_1b_20240704002741.jpg', date: '2024-07-04', caption: 'Americas visible' },
            { image_url: 'https://epic.gsfc.nasa.gov/archive/natural/2024/01/15/jpg/epic_1b_20240115001748.jpg', date: '2024-01-15', caption: 'Atlantic view' },
            { image_url: 'https://epic.gsfc.nasa.gov/archive/natural/2023/08/20/jpg/epic_1b_20230820002248.jpg', date: '2023-08-20', caption: 'Pacific view' },
            { image_url: 'https://epic.gsfc.nasa.gov/archive/natural/2023/03/01/jpg/epic_1b_20230301001738.jpg', date: '2023-03-01', caption: 'Africa & Europe' },
        ];
        this.epicImages = archive.map(e => ({ image_url: e.image_url, date: e.date + ' (archive)', caption: e.caption }));
        this.currentEpicIndex = 0;
        this._renderEpicFallbackFrame(0);
        if (this.epicInterval) clearInterval(this.epicInterval);
        this.epicInterval = setInterval(() => {
            this.currentEpicIndex = (this.currentEpicIndex + 1) % this.epicImages.length;
            this._renderEpicFallbackFrame(this.currentEpicIndex);
        }, 8000);
    }

    _renderEpicFallbackFrame(index) {
        const frame = this.epicImages[index];
        const container = document.getElementById('epic-viewer');
        const dateBadge = document.getElementById('epic-date');
        const frameInfo = document.getElementById('epic-frame-info');
        if (!container) return;

        // Show loading spinner
        container.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;"><div class="neo-spinner-small"></div></div>';

        const img = new Image();
        img.onload = function() {
            container.innerHTML = '';
            var wrapper = document.createElement('div');
            wrapper.style.cssText = 'position:relative;width:100%;height:100%;';
            img.style.cssText = 'width:100%;height:100%;object-fit:contain;';
            wrapper.appendChild(img);
            var badge = document.createElement('div');
            badge.style.cssText = 'position:absolute;top:8px;left:8px;background:rgba(0,0,0,0.55);color:#64b5f6;font-size:10px;padding:3px 8px;border-radius:8px;border:1px solid rgba(100,181,246,0.3);font-weight:600;letter-spacing:.05em;';
            badge.textContent = 'ARCHIVE';
            wrapper.appendChild(badge);
            container.appendChild(wrapper);
        };
        img.onerror = function() {
            console.warn('[EPIC] Archive image failed:', frame.image_url);
            container.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#64748b;font-size:0.85rem;text-align:center;padding:1rem;">NASA EPIC archive temporarily unavailable</div>';
        };
        img.alt = 'EPIC Earth ' + frame.date;
        img.src = frame.image_url;

        if (dateBadge) {
            dateBadge.textContent = frame.date.split(' ')[0];
            dateBadge.style.background  = 'rgba(100,181,246,0.15)';
            dateBadge.style.color       = '#64b5f6';
            dateBadge.style.borderColor = '#64b5f6';
        }
        if (frameInfo) {
            frameInfo.textContent = 'Frame ' + (index+1) + '/' + this.epicImages.length + ' \u2014 ' + (frame.caption || 'Earth view');
        }
    }
    renderEpicError(msg) { this._loadEpicFallback(); }

    renderEpicOffline(msg) { this._loadEpicFallback(); }

    renderEpicFrame(index) {
        const image = this.epicImages[index];
        const container = document.getElementById('epic-viewer');
        const dateBadge = document.getElementById('epic-date');
        const frameInfo = document.getElementById('epic-frame-info');
        if (!container) return;

        // Show spinner while loading
        container.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;"><div class="neo-spinner-small"></div></div>';

        // Preload next image for smoother animation
        const nextIndex = (index + 1) % this.epicImages.length;
        const nextImg = new Image();
        nextImg.src = this.epicImages[nextIndex].image_url;

        const img = new Image();
        img.onload = function() {
            container.innerHTML = '';
            img.style.cssText = 'width:100%;height:100%;object-fit:contain;';
            container.appendChild(img);
        };
        img.onerror = function() {
            console.warn('[EPIC] Image failed to load:', image.image_url);
            container.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#64748b;font-size:0.85rem;text-align:center;padding:1rem;">Image loading... NASA servers may be slow</div>';
        };
        img.alt = 'EPIC Earth View ' + image.date;
        img.src = image.image_url;

        if (dateBadge) {
            dateBadge.textContent = image.date.split(' ')[0];
            dateBadge.className = 'date-badge';
            dateBadge.style.background = 'rgba(46, 213, 115, 0.2)';
            dateBadge.style.color = '#2ed573';
            dateBadge.style.borderColor = '#2ed573';
        }
        if (frameInfo) {
            frameInfo.textContent = 'Frame ' + (index + 1) + '/' + this.epicImages.length;
        }
    }

    rotateEpic(direction) {
        if (this.epicImages.length === 0) return;
        this.currentEpicIndex += direction;
        if (this.currentEpicIndex >= this.epicImages.length) this.currentEpicIndex = 0;
        if (this.currentEpicIndex < 0) this.currentEpicIndex = this.epicImages.length - 1;
        this.renderEpicFrame(this.currentEpicIndex);
        this.startEpicRotation();
    }

    startEpicRotation() {
        if (this.epicInterval) clearInterval(this.epicInterval);
        this.epicInterval = setInterval(() => this.rotateEpic(1), 3000);
    }

    /**
     * Near Earth Objects (New Grid Layout)
     */
    async fetchNeo() {
        try {
            const response = await fetch(`${this.apiBase}/neo?days=7`);
            const data = await response.json();

            if (data.success) {
                this.renderNeoList(data.asteroids);
                this.updateNeoStats(data.asteroids);
            }
        } catch (error) {
            console.error('NEO Error:', error);
            document.getElementById('neo-list-container').innerHTML = '<div style="text-align:center; padding:2rem; color:var(--risk-high);">Signal Lost: Unable to retrieve NEO data.</div>';
        }
    }

    renderNeoList(asteroids) {
        const container = document.getElementById('neo-list-container');
        container.innerHTML = ''; // Clear loading state

        const topAsteroids = asteroids.slice(0, 15); // Show top 15

        topAsteroids.forEach(neo => {
            const item = document.createElement('div');
            item.className = 'neo-item';

            const isHazardous = neo.is_hazardous;
            const distMillions = (neo.miss_distance_km / 1000000).toFixed(1);

            item.innerHTML = `
                <div class="neo-name" style="${isHazardous ? 'color:var(--risk-high);' : ''}">
                    ${neo.name.replace(/[()]/g, '')}
                </div>
                <div class="neo-date">${neo.close_approach_date}</div>
                <div class="neo-dist">${distMillions}M km</div>
                <div class="neo-size">${neo.estimated_diameter_km.toFixed(3)} km</div>
                <div style="text-align: center;">
                    <span class="risk-tag ${isHazardous ? 'hazard' : 'low'}">
                        ${isHazardous ? 'HAZARD' : 'SAFE'}
                    </span>
                </div>
            `;
            container.appendChild(item);
        });
    }

    updateNeoStats(asteroids) {
        const count = asteroids.length;
        const hazardous = asteroids.filter(a => a.is_hazardous).length;
        document.getElementById('neo-count').textContent = count;
        document.getElementById('neo-hazardous').textContent = hazardous;
    }

    /**
     * Mars Weather & Rover (HUD Style)
     */
    async fetchMars() {
        try {
            const response = await fetch(`${this.apiBase}/mars`);
            const data = await response.json();

            if (data.success && data.data) {
                this.renderMarsData(data.data);
            }
        } catch (error) {
            console.error('Mars Error:', error);
            // Default "---" values remain in HTML
        }
    }

    renderMarsData(data) {
        // Weather
        if (data.weather && data.weather.sol) {
            document.getElementById('mars-sol').textContent = data.weather.sol;
            document.getElementById('mars-pressure').textContent = Math.round(data.weather.pressure);
            document.getElementById('mars-high').textContent = Math.round(data.weather.max_temp);
            document.getElementById('mars-low').textContent = Math.round(data.weather.min_temp);
        } else {
            document.getElementById('mars-sol').textContent = 'Offline';
        }

        // Rover
        const roverView = document.getElementById('mars-rover-view');
        if (data.photos && data.photos.length > 0) {
            const photo = data.photos[0];
            roverView.innerHTML = `
                <img src="${photo.img_src}" alt="Mars Rover">
                <div class="rover-overlay">
                    <span>${photo.rover.name}</span>
                    <span>${photo.camera.name}</span>
                </div>
            `;
            // Update header rover name if available
            const headerName = document.getElementById('mars-rover-name');
            if (headerName) headerName.textContent = `(${photo.rover.name})`;
        } else {
            roverView.innerHTML = '<span class="placeholder-text" style="position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:100%; text-align:center;">Imagery Offline</span>';
        }
    }

    toggleMarsView() {
        this.fetchMars(); // Refresh
    }

    openHdImage() {
        // Placeholder for HD image logic if button exists
    }
}

// Initialize when DOM is ready (handles case where DOM is already parsed)
(function initPlanetary() {
    function start() {
        console.log('[PlanetaryOps] DOM ready, creating instance...');
        try {
            window.planetaryOps = new PlanetaryOps();
        } catch (e) {
            console.error('[PlanetaryOps] Failed to initialize:', e);
        }
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();
