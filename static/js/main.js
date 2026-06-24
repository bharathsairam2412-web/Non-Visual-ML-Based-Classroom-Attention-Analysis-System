document.addEventListener("DOMContentLoaded", () => {

    // Set common defaults for Chart.js
    if (typeof Chart !== 'undefined') {
        Chart.defaults.color = '#94a3b8';
        Chart.defaults.font.family = "'Outfit', sans-serif";
        Chart.defaults.scale.grid.color = 'rgba(255, 255, 255, 0.05)';
    }

    const currentPath = window.location.pathname;

    if (currentPath === '/dashboard') {
        initDashboard();
    } else if (currentPath === '/records') {
        initRecordsPage();
    }
});

let attendanceChartInstance = null;
let noiseChartInstance = null;
let noiseHistoryParams = [];

async function initDashboard() {
    const form = document.getElementById('prediction-form');
    if (!form) return;

    // Render empty charts on initial load
    renderAttendanceChart(0, 0);
    renderNoiseChart([0,0,0,0,0,0,0]);

    // Create error message element if it doesn't exist
    let errorBox = document.getElementById('form-error-msg');
    if (!errorBox) {
        errorBox = document.createElement('div');
        errorBox.id = 'form-error-msg';
        errorBox.style.cssText = `
            display: none;
            margin-top: 1rem;
            padding: 0.75rem 1rem;
            background: rgba(239, 68, 68, 0.15);
            border: 1px solid rgba(239, 68, 68, 0.5);
            border-radius: 8px;
            color: #f87171;
            font-size: 0.9rem;
            font-weight: 500;
        `;
        form.appendChild(errorBox);
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const avg_noise = parseFloat(document.getElementById('input-noise').value);
        const late_percentage = parseFloat(document.getElementById('input-late').value);
        const early_percentage = parseFloat(document.getElementById('input-early').value);
        const interaction_count = parseInt(document.getElementById('input-interaction').value);

        // --- Negative Number Validation ---
        const negativeFields = [];
        if (avg_noise < 0)          negativeFields.push('Average Noise');
        if (late_percentage < 0)    negativeFields.push('Late Arrival %');
        if (early_percentage < 0)   negativeFields.push('Early Exit %');
        if (interaction_count < 0)  negativeFields.push('Interaction Count');

        if (negativeFields.length > 0) {
            errorBox.style.display = 'block';
            errorBox.innerHTML = `⚠️ Negative values are not allowed for: <strong>${negativeFields.join(', ')}</strong>. Please enter 0 or a positive number.`;
            return; // Stop form submission
        } else {
            errorBox.style.display = 'none';
        }

        try {
            const response = await fetch('/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ avg_noise, late_percentage, early_percentage, interaction_count })
            });
            const stats = await response.json();

            // Update Stat Cards with animation
            animateValue('late-perc-val', stats.late_percentage, '%');
            animateValue('early-perc-val', stats.early_percentage, '%');
            animateValue('noise-val', stats.avg_noise, ' dB');
            animateValue('interaction-val', stats.interaction_count, '');

            // Update ML Prediction
            const attentionEl = document.getElementById('attention-val');
            if (attentionEl) {
                attentionEl.innerText = stats.attention_level;
                if (stats.attention_level === 'High') {
                    attentionEl.style.color = 'var(--success)';
                } else if (stats.attention_level === 'Medium') {
                    attentionEl.style.color = 'var(--warning)';
                } else if (stats.attention_level === 'Low') {
                    attentionEl.style.color = 'var(--error)';
                } else {
                    attentionEl.style.color = 'var(--text-main)';
                }
            }

            // Update local noise history for the chart
            noiseHistoryParams.push(stats.avg_noise);
            if (noiseHistoryParams.length > 7) {
                noiseHistoryParams.shift();
            }

            // Render Charts
            renderAttendanceChart(stats.late_percentage, stats.early_percentage);
            renderNoiseChart([...noiseHistoryParams]);

        } catch (error) {
            console.error("Error predicting:", error);
        }
    });
}

// ---- Helper: format session label ----
function formatSessionLabel(start, end, numStudents) {
    return `${start} – ${end}  ·  ${numStudents} students`;
}

// ---- Records Page initialiser ----
async function initRecordsPage() {
    // 1. Load current session config and populate banner + form inputs
    try {
        const res  = await fetch('/session');
        const sess = await res.json();

        const banner = document.getElementById('session-info-text');
        if (banner) banner.textContent = formatSessionLabel(sess.start, sess.end, sess.num_students);

        const startInput    = document.getElementById('data-session-start');
        const endInput      = document.getElementById('data-session-end');
        const studentsInput = document.getElementById('data-session-students');
        if (startInput)    startInput.value    = sess.start;
        if (endInput)      endInput.value      = sess.end;
        if (studentsInput) studentsInput.value  = sess.num_students;
    } catch (err) {
        console.error('Could not fetch session config:', err);
    }

    // 2. Toggle the adjust panel
    const toggleBtn  = document.getElementById('toggle-session-panel-btn');
    const panel      = document.getElementById('data-session-panel');
    if (toggleBtn && panel) {
        toggleBtn.addEventListener('click', () => {
            const open = panel.style.display !== 'none';
            panel.style.display = open ? 'none' : 'block';
            toggleBtn.textContent = open ? '✏️ Adjust Session' : '✖ Close';
        });
    }

    // 3. Session form submit → call /set-session then reload table
    const dataSessionForm   = document.getElementById('data-session-form');
    const dataSessionStatus = document.getElementById('data-session-status');
    const applyBtn          = document.getElementById('data-apply-session-btn');

    if (dataSessionForm) {
        dataSessionForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const sessionStart = document.getElementById('data-session-start').value;
            const sessionEnd   = document.getElementById('data-session-end').value;
            const numStudents  = parseInt(document.getElementById('data-session-students').value) || 50;

            applyBtn.disabled    = true;
            applyBtn.textContent = 'Applying…';

            try {
                const res  = await fetch('/set-session', {
                    method:  'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body:    JSON.stringify({ session_start: sessionStart, session_end: sessionEnd, num_students: numStudents })
                });
                const data = await res.json();

                if (!res.ok) {
                    dataSessionStatus.style.display    = 'block';
                    dataSessionStatus.style.background = 'rgba(239, 68, 68, 0.15)';
                    dataSessionStatus.style.border     = '1px solid rgba(239, 68, 68, 0.4)';
                    dataSessionStatus.style.color      = '#f87171';
                    dataSessionStatus.innerHTML        = `⚠️ ${data.error}`;
                } else {
                    dataSessionStatus.style.display    = 'block';
                    dataSessionStatus.style.background = 'rgba(16, 185, 129, 0.12)';
                    dataSessionStatus.style.border     = '1px solid rgba(16, 185, 129, 0.4)';
                    dataSessionStatus.style.color      = '#34d399';
                    dataSessionStatus.innerHTML        = `✅ Session updated to <strong>${data.session_start} – ${data.session_end}</strong> with <strong>${data.num_students} students</strong>. Table refreshed.`;

                    // Update the banner
                    const banner = document.getElementById('session-info-text');
                    if (banner) banner.textContent = formatSessionLabel(data.session_start, data.session_end, data.num_students);

                    // Reload the student table with fresh data
                    await loadStudentTable();
                }
            } catch (err) {
                dataSessionStatus.style.display = 'block';
                dataSessionStatus.style.color   = '#f87171';
                dataSessionStatus.innerHTML     = '⚠️ Failed to connect to server.';
            }

            applyBtn.disabled    = false;
            applyBtn.textContent = 'Apply & Regenerate';
        });
    }

    // 4. Load student table initially
    await loadStudentTable();
}

async function loadStudentTable() {
    try {
        const response = await fetch('/data');
        const dataList = await response.json();

        const tableBody = document.querySelector('#student-table tbody');
        tableBody.innerHTML = '';

        if (dataList.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center">No data available</td></tr>';
            return;
        }

        dataList.forEach(student => {
            const tr = document.createElement('tr');

            const statusClass = student.is_late ? "badge late" : "badge on-time";
            const statusText  = student.is_late ? "Late" : "On-Time";

            const exitClass = student.is_early_exit ? "badge early" : "badge normal";
            const exitText  = student.is_early_exit ? "Early Exit" : "Normal";

            tr.innerHTML = `
                <td>${student.id}</td>
                <td><strong>${student.name}</strong></td>
                <td>${student.entry_time}</td>
                <td><span class="${statusClass}">${statusText}</span></td>
                <td>${student.exit_time}</td>
                <td><span class="${exitClass}">${exitText}</span></td>
            `;
            tableBody.appendChild(tr);
        });
    } catch (error) {
        console.error("Error fetching student records:", error);
        document.querySelector('#student-table tbody').innerHTML = '<tr><td colspan="6" class="text-center">Failed to load data.</td></tr>';
    }
}

function renderAttendanceChart(late, early) {
    const ctx = document.getElementById('attendanceChart');
    if (!ctx) return;

    if (attendanceChartInstance) {
        attendanceChartInstance.destroy();
    }

    const onTime = Math.max(100 - late - early, 0); // improved logic compared to before

    attendanceChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['On-time', 'Late Arrival', 'Early Exit'],
            datasets: [{
                label: '% of Class',
                data: [onTime, late, early],
                backgroundColor: [
                    'rgba(16, 185, 129, 0.8)', // Success green
                    'rgba(239, 68, 68, 0.8)',  // Error red
                    'rgba(245, 158, 11, 0.8)'  // Warning orange
                ],
                borderRadius: 6,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        callback: function (value) {
                            return value + '%';
                        }
                    }
                }
            }
        }
    });
}

function renderNoiseChart(noiseHistory) {
    const ctx = document.getElementById('noiseChart');
    if (!ctx) return;

    if (noiseChartInstance) {
        noiseChartInstance.destroy();
    }

    const labels = noiseHistory.map((_, i) => {
        let diff = (noiseHistory.length - 1 - i);
        return diff === 0 ? 'Now' : `-${diff}`;
    });

    const gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.5)'); // Blue
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

    noiseChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Avg Noise (dB)',
                data: noiseHistory,
                borderColor: '#3b82f6',
                backgroundColor: gradient,
                borderWidth: 3,
                tension: 0.4, // Smooth curve
                fill: true,
                pointBackgroundColor: '#fff',
                pointBorderColor: '#3b82f6',
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            return context.parsed.y + ' dB';
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true, // Show to 0 just in case
                    max: 100
                }
            }
        }
    });
}

// Helper specific to animate value updates over 1 second
function animateValue(id, target, suffix = '') {
    const obj = document.getElementById(id);
    if (!obj) return;

    // start value is 0
    let startTimestamp = null;
    const duration = 1000;
    const start = 0;

    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);

        let current = Math.floor(progress * (target - start) + start);
        if (target % 1 !== 0) { // If target is a float
            current = (progress * (target - start) + start).toFixed(1);
        }

        obj.innerHTML = current + suffix;
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerHTML = target + suffix;
        }
    };
    window.requestAnimationFrame(step);
}
