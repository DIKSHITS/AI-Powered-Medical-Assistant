// HOSPITAL FINDER - REPLACEMENT CODE
// Replace lines 398-457 in main.js with this:

async function findNearbyHospitals(lat, lng) {
    hospitalList.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Preparing search...</p></div>';

    setTimeout(() => {
        hospitalList.innerHTML = `
            <div style="text-align: center; padding: 2rem;">
                <p style="margin-bottom: 1.5rem; color: var(--color-text-primary); font-size: 1.1rem;">
                    🗺️ Search for nearby medical facilities
                </p>
                <div style="display: flex; flex-direction: column; gap: 0.75rem; max-width: 400px; margin: 0 auto;">
                    <a href="https://www.google.com/maps/search/hospitals+near+me/@${lat},${lng},14z" 
                       target="_blank" 
                       class="hospital-btn" 
                       style="width: 100%; padding: 1rem; font-size: 1rem; text-decoration: none;">
                        🏥 Search Hospitals
                    </a>
                    <a href="https://www.google.com/maps/search/clinics+near+me/@${lat},${lng},14z" 
                       target="_blank" 
                       class="hospital-btn secondary" 
                       style="width: 100%; padding: 1rem; font-size: 1rem; text-decoration: none;">
                        🏪 Search Clinics
                    </a>
                    <a href="https://www.google.com/maps/search/pharmacy+near+me/@${lat},${lng},14z" 
                       target="_blank" 
                       class="hospital-btn secondary" 
                       style="width: 100%; padding: 1rem; font-size: 1rem; text-decoration: none;">
                        💊 Search Pharmacies
                    </a>
                    <a href="https://www.google.com/maps/search/emergency+room+near+me/@${lat},${lng},14z" 
                       target="_blank" 
                       class="hospital-btn" 
                       style="width: 100%; padding: 1rem; font-size: 1rem; background: #ef4444; border-color: #ef4444; text-decoration: none;">
                        🚨 Emergency Services
                    </a>
                </div>
                <p style="margin-top: 1.5rem; font-size: 0.875rem; color: var(--color-text-secondary);">
                    Your location: ${lat.toFixed(4)}, ${lng.toFixed(4)}
                </p>
            </div>
        `;
    }, 500);
}
