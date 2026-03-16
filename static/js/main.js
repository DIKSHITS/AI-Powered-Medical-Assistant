// ==========================================
// AI Doctor - Client-Side JavaScript
// Handles audio recording, file upload, and API communication
// ==========================================

// === STATE MANAGEMENT ===
let mediaRecorder = null;
let audioChunks = [];
let recordingStartTime = null;
let recordingInterval = null;
let audioBlob = null;
let imageFile = null;

// === DOM ELEMENTS ===
const recordBtn = document.getElementById('recordBtn');
const recordingIndicator = document.getElementById('recordingIndicator');
const recordingTime = document.getElementById('recordingTime');
const audioPlayback = document.getElementById('audioPlayback');
const imageInput = document.getElementById('imageInput');
const uploadArea = document.getElementById('uploadArea');
const imagePreview = document.getElementById('imagePreview');
const previewImg = document.getElementById('previewImg');
const removeImageBtn = document.getElementById('removeImage');
const submitBtn = document.getElementById('submitBtn');
const loadingState = document.getElementById('loadingState');
const resultsContainer = document.getElementById('resultsContainer');
const transcriptionText = document.getElementById('transcriptionText');
const diagnosisText = document.getElementById('diagnosisText');
const doctorAudio = document.getElementById('doctorAudio');

// === THEME SWITCHING ===
const themeButtons = document.querySelectorAll('.theme-btn');

themeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const theme = btn.dataset.theme;
        document.body.setAttribute('data-theme', theme);

        // Update active button
        themeButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        // Save preference
        localStorage.setItem('preferred-theme', theme);
    });
});

// Load saved theme on page load
document.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('preferred-theme') || 'futuristic';
    document.body.setAttribute('data-theme', savedTheme);
    themeButtons.forEach(btn => {
        if (btn.dataset.theme === savedTheme) {
            btn.classList.add('active');
        }
    });
});

// === AUDIO RECORDING ===
recordBtn.addEventListener('click', async () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
        // Stop recording
        mediaRecorder.stop();
        recordBtn.classList.remove('recording');
        recordBtn.querySelector('.record-text').textContent = 'Start Recording';
        recordingIndicator.classList.remove('active');
        clearInterval(recordingInterval);
    } else {
        // Start recording
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];

            mediaRecorder.ondataavailable = (event) => {
                audioChunks.push(event.data);
            };

            mediaRecorder.onstop = () => {
                audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                const audioUrl = URL.createObjectURL(audioBlob);
                audioPlayback.src = audioUrl;
                audioPlayback.style.display = 'block';

                // Enable submit button if we have audio
                updateSubmitButton();

                // Stop all tracks
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            recordBtn.classList.add('recording');
            recordBtn.querySelector('.record-text').textContent = 'Stop Recording';
            recordingIndicator.classList.add('active');

            // Start timer
            recordingStartTime = Date.now();
            recordingInterval = setInterval(updateRecordingTime, 100);

        } catch (error) {
            console.error('Error accessing microphone:', error);
            alert('Could not access your microphone. Please grant permission and try again.');
        }
    }
});

function updateRecordingTime() {
    const elapsed = Math.floor((Date.now() - recordingStartTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    recordingTime.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// === IMAGE UPLOAD ===
uploadArea.addEventListener('click', () => {
    imageInput.click();
});

imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
        handleImageFile(file);
    }
});

// Drag and drop
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');

    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        handleImageFile(file);
    }
});

function handleImageFile(file) {
    imageFile = file;
    const reader = new FileReader();

    reader.onload = (e) => {
        previewImg.src = e.target.result;
        uploadArea.style.display = 'none';
        imagePreview.style.display = 'block';
        updateSubmitButton();
    };

    reader.readAsDataURL(file);
}

removeImageBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    imageFile = null;
    imageInput.value = '';
    uploadArea.style.display = 'block';
    imagePreview.style.display = 'none';
    updateSubmitButton();
});

// === CAMERA CAPTURE ===
const cameraBtn = document.getElementById('cameraBtn');
const cameraPreview = document.getElementById('cameraPreview');
const cameraVideo = document.getElementById('cameraVideo');
const captureBtn = document.getElementById('captureBtn');
const cancelCameraBtn = document.getElementById('cancelCameraBtn');
let cameraStream = null;

cameraBtn.addEventListener('click', async (e) => {
    e.stopPropagation();

    try {
        // Try with user-facing camera first
        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user' }
            });
        } catch (err) {
            // Fallback: try without facingMode constraint
            console.log('User-facing camera not available, trying default camera:', err);
            cameraStream = await navigator.mediaDevices.getUserMedia({
                video: true
            });
        }

        cameraVideo.srcObject = cameraStream;
        uploadArea.style.display = 'none';
        cameraPreview.style.display = 'block';

    } catch (error) {
        console.error('Camera access error:', error);

        // Show specific error message
        let errorMsg = 'Could not access your camera. ';
        if (error.name === 'NotAllowedError') {
            errorMsg += 'Please grant camera permission in your browser settings and try again.';
        } else if (error.name === 'NotFoundError') {
            errorMsg += 'No camera found on your device.';
        } else if (error.name === 'NotReadableError') {
            errorMsg += 'Camera is already in use by another application.';
        } else {
            errorMsg += `Error: ${error.message}`;
        }

        alert(errorMsg);
    }
});

captureBtn.addEventListener('click', () => {
    // Create a canvas to capture the current video frame
    const canvas = document.createElement('canvas');
    canvas.width = cameraVideo.videoWidth;
    canvas.height = cameraVideo.videoHeight;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(cameraVideo, 0, 0);

    // Convert canvas to blob
    canvas.toBlob((blob) => {
        imageFile = new File([blob], 'camera-capture.jpg', { type: 'image/jpeg' });

        // Show preview
        canvas.toBlob((previewBlob) => {
            const url = URL.createObjectURL(previewBlob);
            previewImg.src = url;

            // Stop camera and show preview
            stopCamera();
            cameraPreview.style.display = 'none';
            imagePreview.style.display = 'block';
            updateSubmitButton();
        }, 'image/jpeg');
    }, 'image/jpeg');
});

cancelCameraBtn.addEventListener('click', () => {
    stopCamera();
    cameraPreview.style.display = 'none';
    uploadArea.style.display = 'block';
});

function stopCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }
}

// === SUBMIT BUTTON === 
function updateSubmitButton() {
    // Enable if we have audio (image is optional)
    submitBtn.disabled = !audioBlob;
}

submitBtn.addEventListener('click', async () => {
    if (!audioBlob) {
        alert('Please record your symptoms first.');
        return;
    }

    // Show loading state
    loadingState.style.display = 'flex';
    resultsContainer.style.display = 'none';

    // Prepare form data
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');

    if (imageFile) {
        formData.append('image', imageFile);
    }

    // Create timeout promise (60 seconds)
    const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timeout')), 60000);
    });

    try {
        // Race between fetch and timeout
        const response = await Promise.race([
            fetch('/api/analyze', {
                method: 'POST',
                body: formData
            }),
            timeoutPromise
        ]);

        const data = await response.json();

        if (response.ok && data.success) {
            // Display results
            transcriptionText.textContent = data.transcription;
            diagnosisText.textContent = data.diagnosis;
            doctorAudio.src = data.audio_url;

            // Hide loading, show results
            loadingState.style.display = 'none';
            resultsContainer.style.display = 'block';

            // Auto-play doctor's response
            doctorAudio.play().catch(err => {
                console.log('Autoplay prevented:', err);
            });
        } else {
            // Show error in results area
            transcriptionText.textContent = '⚠️ Error';
            diagnosisText.textContent = data.error || 'Analysis failed. Check your GROQ API key in .env file';

            loadingState.style.display = 'none';
            resultsContainer.style.display = 'block';
        }

    } catch (error) {
        console.error('Error:', error);

        // Show error in UI
        transcriptionText.textContent = '❌ Error';
        if (error.message.includes('timeout')) {
            diagnosisText.textContent = 'Server timeout. Check if Flask is running and your API keys are valid.';
        } else {
            diagnosisText.textContent = 'Cannot connect to server. Ensure Flask is running (python app.py)';
        }

        loadingState.style.display = 'none';
        resultsContainer.style.display = 'block';
    }
});

// === INITIALIZE ===
updateSubmitButton();

// === HOSPITAL FINDER ===
const getLocationBtn = document.getElementById('getLocationBtn');
const locationStatus = document.getElementById('locationStatus');
const hospitalList = document.getElementById('hospitalList');

getLocationBtn.addEventListener('click', async () => {
    if (!navigator.geolocation) {
        locationStatus.textContent = 'Geolocation is not supported by your browser';
        locationStatus.className = 'location-status error';
        return;
    }

    // Disable button and show loading
    getLocationBtn.disabled = true;
    locationStatus.className = 'location-status loading';
    locationStatus.textContent = 'Getting your location...';

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude, longitude } = position.coords;

            locationStatus.className = 'location-status success';
            locationStatus.textContent = `Location found: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

            // Find nearby hospitals
            await findNearbyHospitals(latitude, longitude);

            getLocationBtn.disabled = false;
        },
        (error) => {
            let errorMessage = '';
            switch (error.code) {
                case error.PERMISSION_DENIED:
                    errorMessage = 'Location permission denied. Please enable location access.';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMessage = 'Location information unavailable.';
                    break;
                case error.TIMEOUT:
                    errorMessage = 'Location request timed out.';
                    break;
                default:
                    errorMessage = 'An unknown error occurred.';
            }

            locationStatus.className = 'location-status error';
            locationStatus.textContent = errorMessage;
            getLocationBtn.disabled = false;
        },
        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        }
    );
});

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

function calculateDistance(lat1, lon1, lat2, lon2) {
    // Haversine formula to calculate distance between two coordinates in km
    const R = 6371; // Radius of Earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;

    return distance;
}

// === MEDICAL REPORT ANALYZER ===
const reportInput = document.getElementById('reportInput');
const reportUploadArea = document.getElementById('reportUploadArea');
const reportPreview = document.getElementById('reportPreview');
const reportPreviewImg = document.getElementById('reportPreviewImg');
const pdfPreview = document.getElementById('pdfPreview');
const reportFilename = document.getElementById('reportFilename');
const removeReportBtn = document.getElementById('removeReport');
const analyzeReportBtn = document.getElementById('analyzeReportBtn');
const reportLoadingState = document.getElementById('reportLoadingState');
const reportEmptyState = document.getElementById('reportEmptyState');
const reportResultsContainer = document.getElementById('reportResultsContainer');
const reportSummary = document.getElementById('reportSummary');
const reportFindings = document.getElementById('reportFindings');
const reportRecommendations = document.getElementById('reportRecommendations');

let reportFile = null;

// Click to upload
reportUploadArea.addEventListener('click', () => {
    reportInput.click();
});

// File input change
reportInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        handleReportFile(file);
    }
});

// Drag and drop
reportUploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    reportUploadArea.classList.add('dragover');
});

reportUploadArea.addEventListener('dragleave', () => {
    reportUploadArea.classList.remove('dragover');
});

reportUploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    reportUploadArea.classList.remove('dragover');

    const file = e.dataTransfer.files[0];
    if (file) {
        handleReportFile(file);
    }
});

function handleReportFile(file) {
    reportFile = file;
    reportFilename.textContent = file.name;

    // Hide upload area, show preview
    reportUploadArea.style.display = 'none';
    reportPreview.style.display = 'block';

    // Check if it's an image or PDF
    if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
            reportPreviewImg.src = e.target.result;
            reportPreviewImg.style.display = 'block';
            pdfPreview.style.display = 'none';
        };
        reader.readAsDataURL(file);
    } else if (file.type === 'application/pdf') {
        reportPreviewImg.style.display = 'none';
        pdfPreview.style.display = 'flex';
    }

    // Enable analyze button
    analyzeReportBtn.disabled = false;
}

// Remove report
removeReportBtn.addEventListener('click', () => {
    reportFile = null;
    reportInput.value = '';
    reportUploadArea.style.display = 'block';
    reportPreview.style.display = 'none';
    analyzeReportBtn.disabled = true;

    // Hide results
    reportResultsContainer.style.display = 'none';
    reportEmptyState.style.display = 'flex';
});

// Analyze report
analyzeReportBtn.addEventListener('click', async () => {
    if (!reportFile) {
        alert('Please upload a medical report first.');
        return;
    }

    // Show loading state
    reportLoadingState.style.display = 'flex';
    reportEmptyState.style.display = 'none';
    reportResultsContainer.style.display = 'none';

    // Prepare form data
    const formData = new FormData();
    formData.append('report', reportFile);

    try {
        const response = await fetch('/api/analyze-report', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (response.ok && data.success) {
            // Display results
            reportSummary.textContent = data.summary;
            reportFindings.textContent = data.findings;
            reportRecommendations.textContent = data.recommendations;

            // Hide loading, show results
            reportLoadingState.style.display = 'none';
            reportResultsContainer.style.display = 'block';
        } else {
            // Show error
            reportSummary.textContent = '⚠️ Error';
            reportFindings.textContent = data.error || 'Analysis failed. Please try again.';
            reportRecommendations.textContent = 'Please ensure your API keys are properly configured.';

            reportLoadingState.style.display = 'none';
            reportResultsContainer.style.display = 'block';
        }

    } catch (error) {
        console.error('Error analyzing report:', error);

        // Show error
        reportSummary.textContent = '❌ Error';
        reportFindings.textContent = 'Cannot connect to server. Ensure Flask is running.';
        reportRecommendations.textContent = 'Run: python app.py';

        reportLoadingState.style.display = 'none';
        reportResultsContainer.style.display = 'block';
    }
});
