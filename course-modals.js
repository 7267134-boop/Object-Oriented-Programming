/**
 * ==============================================================================
 * course-modals.js — מנוע ההדרכה והפצת הקורס
 * תכנות מונחה עצמים (20906) • האוניברסיטה הפתוחה
 * ==============================================================================
 * 1. חלון מדריך ומפת האתר (מוצג אוטומטית בכניסה ראשונה אי-פעם לעמוד הראשי בלבד)
 * 2. חלון שיתוף ומאגר הקורסים (מוצג בעמוד הראשי בלבד החל מ-24 שעות לאחר כניסה ראשונה וכל 5 ימים)
 * מנוהל במלואו באמצעות localStorage ללא איסוף מידע וללא שרת.
 * ==============================================================================
 */

(function () {
    'use strict';

    if (window.__OOP_MODALS_INITIALIZED__) return;
    window.__OOP_MODALS_INITIALIZED__ = true;

    const COURSE_URL = 'https://object-oriented-programming.pages.dev/';
    const PORTAL_URL = 'https://all-the-courses.pages.dev/';

    const STORAGE_KEYS = {
        FIRST_VISIT: 'oop_modal_first_seen_ts',
        WELCOME_SHOWN: 'oop_welcome_modal_shown',
        SHARE_LAST_SHOWN: 'oop_last_share_popup_ts'
    };

    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const FIVE_DAYS_MS = 5 * ONE_DAY_MS;

    let activeWelcomeEscHandler = null;
    let activeShareEscHandler = null;

    function isMainPage() {
        try {
            const pathname = (window.location.pathname || '').toLowerCase().replace(/\\/g, '/');
            if (pathname === '' || pathname === '/' || pathname.endsWith('/')) return true;
            const segments = pathname.split('/').filter(Boolean);
            if (segments.length === 0) return true;
            const lastSegment = segments[segments.length - 1];
            return lastSegment === 'index.html' || lastSegment === 'index.htm' || lastSegment === 'index';
        } catch (e) {
            return false;
        }
    }

    function isStorageAvailable() {
        try {
            const testKey = '__oop_ls_test__';
            localStorage.setItem(testKey, '1');
            localStorage.removeItem(testKey);
            return true;
        } catch (e) {
            return false;
        }
    }

    function injectStyles() {
        if (document.getElementById('oop-modals-styles')) return;

        const styleEl = document.createElement('style');
        styleEl.id = 'oop-modals-styles';
        styleEl.textContent = `
            @keyframes oopFadeInBackdrop {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes oopScaleInModal {
                from { opacity: 0; transform: scale(0.94) translateY(16px); }
                to { opacity: 1; transform: scale(1) translateY(0); }
            }
            @keyframes oopToastSlide {
                from { opacity: 0; transform: translate(-50%, -20px); }
                to { opacity: 1; transform: translate(-50%, 0); }
            }

            .oop-backdrop {
                position: fixed;
                inset: 0;
                background: rgba(15, 23, 42, 0.72);
                backdrop-filter: blur(4px);
                -webkit-backdrop-filter: blur(4px);
                z-index: 99999;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 16px;
                opacity: 0;
                animation: oopFadeInBackdrop 0.25s ease-out forwards;
                font-family: 'Heebo', 'Rubik', system-ui, -apple-system, sans-serif;
                direction: rtl;
                text-align: right;
                box-sizing: border-box;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
            }
            .oop-backdrop * {
                box-sizing: border-box;
            }

            .oop-modal-card {
                position: relative;
                width: 100%;
                background: #ffffff;
                color: #0f172a;
                border: 1.5px solid #e9d5ff;
                border-radius: 22px;
                box-shadow: 0 24px 54px -12px rgba(15, 23, 42, 0.42), 0 0 28px rgba(147, 51, 234, 0.22);
                display: flex;
                flex-direction: column;
                max-height: 88vh;
                opacity: 0;
                animation: oopScaleInModal 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                overflow: hidden;
            }
            .oop-modal-card.welcome-size {
                max-width: 800px;
            }
            .oop-modal-card.share-size {
                max-width: 560px;
            }

            .oop-close-btn {
                position: absolute;
                top: 14px;
                left: 14px;
                width: 36px;
                height: 36px;
                border-radius: 50%;
                background: #f1f5f9;
                border: 1px solid #cbd5e1;
                color: #334155;
                font-size: 17px;
                font-weight: 700;
                line-height: 1;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s ease;
                z-index: 10;
            }
            .oop-close-btn:hover {
                background: #ef4444;
                color: #ffffff;
                border-color: #ef4444;
                transform: rotate(90deg);
            }

            .oop-header {
                padding: 20px 26px 14px 56px;
                border-bottom: 1px solid #e9d5ff;
                background: linear-gradient(180deg, #faf5ff 0%, #ffffff 100%);
                position: relative;
                flex-shrink: 0;
            }
            .oop-badge {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 4px 12px;
                border-radius: 9999px;
                font-size: 12.5px;
                font-weight: 800;
                background: #faf5ff;
                color: #7e22ce;
                border: 1px solid #e9d5ff;
                margin-bottom: 8px;
            }
            .oop-title {
                margin: 0 0 4px 0;
                font-size: 20px;
                font-weight: 900;
                color: #7e22ce;
                line-height: 1.3;
            }
            .oop-subtitle {
                margin: 0;
                font-size: 13.5px;
                color: #475569;
                line-height: 1.45;
            }

            .oop-body {
                padding: 18px 26px;
                overflow-y: auto;
                -webkit-overflow-scrolling: touch;
                flex-grow: 1;
            }

            .oop-guide-card {
                background: linear-gradient(135deg, #faf5ff 0%, #ffffff 100%);
                border: 1px solid #e9d5ff;
                border-radius: 14px;
                padding: 14px 16px;
                margin-bottom: 16px;
            }
            .oop-guide-title {
                font-size: 14.5px;
                font-weight: 800;
                color: #7e22ce;
                margin-bottom: 4px;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .oop-guide-text {
                font-size: 13.5px;
                color: #334155;
                line-height: 1.55;
                margin: 0;
            }

            .oop-acc-container {
                display: flex;
                flex-direction: column;
                gap: 10px;
                margin-bottom: 10px;
            }
            .oop-acc-item {
                border: 1.5px solid #e2e8f0;
                background: #ffffff;
                border-radius: 14px;
                transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
                overflow: hidden;
                flex-shrink: 0;
            }
            .oop-acc-item:hover {
                border-color: #e9d5ff;
                background: #faf5ff;
                box-shadow: 0 4px 14px rgba(147, 51, 234, 0.16);
            }
            .oop-acc-item.open {
                border-color: #9333ea;
                box-shadow: 0 4px 18px rgba(147, 51, 234, 0.18);
                background: #ffffff;
            }
            .oop-acc-header {
                width: 100%;
                background: none;
                border: none;
                padding: 13px 16px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                cursor: pointer;
                text-align: right;
                gap: 12px;
                font-family: inherit;
            }
            .oop-acc-header-left {
                display: flex;
                align-items: center;
                gap: 12px;
                flex: 1;
                min-width: 0;
            }
            .oop-acc-icon {
                font-size: 20px;
                width: 38px;
                height: 38px;
                border-radius: 10px;
                background: #faf5ff;
                border: 1px solid #e9d5ff;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .oop-acc-header-text {
                flex: 1;
                min-width: 0;
            }
            .oop-acc-name {
                font-size: 14.5px;
                font-weight: 800;
                color: #0f172a;
                line-height: 1.35;
                margin-bottom: 2px;
            }
            .oop-acc-item.open .oop-acc-name {
                color: #7e22ce;
            }
            .oop-acc-snippet {
                font-size: 12.5px;
                color: #64748b;
                line-height: 1.4;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .oop-acc-chevron {
                font-size: 12px;
                color: #94a3b8;
                width: 28px;
                height: 28px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: transform 0.25s ease, color 0.2s ease, background 0.2s ease;
                flex-shrink: 0;
            }
            .oop-acc-item.open .oop-acc-chevron {
                transform: rotate(180deg);
                color: #9333ea;
                background: #faf5ff;
            }

            .oop-acc-content {
                display: none;
                padding: 0 18px 16px 18px;
                animation: oopFadeInBackdrop 0.2s ease-out forwards;
            }
            .oop-acc-item.open .oop-acc-content {
                display: block;
            }
            .oop-acc-desc {
                font-size: 13.5px;
                color: #0f172a;
                line-height: 1.65;
                padding-top: 12px;
                border-top: 1px dashed #e9d5ff;
            }
            .oop-acc-desc code {
                background: #f1f5f9;
                padding: 1px 5px;
                border-radius: 5px;
                font-size: 12px;
                color: #0f172a;
                direction: ltr;
                unicode-bidi: isolate;
            }
            .oop-acc-tags {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                margin: 12px 0 8px 0;
            }
            .oop-tag {
                font-size: 11.5px;
                font-weight: 700;
                background: #faf5ff;
                color: #7e22ce;
                border: 1px solid #e9d5ff;
                padding: 2px 10px;
                border-radius: 9999px;
            }
            .oop-acc-action-btn {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12.5px;
                font-weight: 800;
                color: #ffffff;
                background: #9333ea;
                padding: 7px 14px;
                border-radius: 9px;
                text-decoration: none;
                margin-top: 6px;
                transition: background 0.15s ease, transform 0.15s ease;
            }
            .oop-acc-action-btn:hover {
                background: #7e22ce;
                transform: translateX(-2px);
            }

            .oop-footer {
                padding: 14px 26px;
                border-top: 1px solid #e2e8f0;
                background: #f8fafc;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                flex-wrap: wrap;
                flex-shrink: 0;
            }
            .oop-footer-notice {
                font-size: 12.5px;
                color: #475569;
                font-weight: 600;
                line-height: 1.45;
                flex: 1;
                min-width: 200px;
            }
            .oop-btn-row {
                display: flex;
                gap: 8px;
                align-items: center;
            }
            .oop-btn-primary {
                background: #9333ea;
                color: #ffffff;
                border: none;
                padding: 8px 18px;
                border-radius: 10px;
                font-size: 13.5px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                text-decoration: none;
                transition: background 0.15s ease, transform 0.15s ease;
            }
            .oop-btn-primary:hover {
                background: #7e22ce;
                transform: translateY(-1px);
            }
            .oop-btn-secondary {
                background: #ffffff;
                border: 1.5px solid #cbd5e1;
                color: #334155;
                padding: 8px 14px;
                border-radius: 10px;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                text-decoration: none;
                transition: all 0.15s ease;
            }
            .oop-btn-secondary:hover {
                background: #f1f5f9;
                border-color: #94a3b8;
            }
            .oop-btn-success {
                background: #10b981 !important;
                border-color: #10b981 !important;
                color: #ffffff !important;
            }

            .oop-share-box {
                background: #faf5ff;
                border: 1.5px solid #e9d5ff;
                border-radius: 14px;
                padding: 14px 16px;
                margin-bottom: 14px;
            }
            .oop-share-text {
                margin: 0;
                font-size: 13.5px;
                color: #1e293b;
                line-height: 1.6;
                font-weight: 600;
            }
            .oop-share-hub-card {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 14px;
                padding: 14px 16px;
                background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
                border: 1.5px solid #bbf7d0;
                border-radius: 14px;
                flex-wrap: wrap;
            }
            .oop-hub-btn {
                padding: 8px 16px;
                background: #16a34a;
                color: #ffffff;
                text-decoration: none;
                border-radius: 10px;
                font-weight: 800;
                font-size: 13px;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                box-shadow: 0 4px 12px rgba(22, 163, 74, 0.25);
                white-space: nowrap;
                transition: background 0.15s ease, transform 0.15s ease;
            }
            .oop-hub-btn:hover {
                background: #15803d;
                transform: translateY(-1px);
            }

            .oop-toast {
                position: fixed;
                top: 24px;
                left: 50%;
                transform: translateX(-50%);
                background: #0f172a;
                color: #ffffff;
                padding: 11px 22px;
                border-radius: 9999px;
                font-size: 13.5px;
                font-weight: 700;
                display: flex;
                align-items: center;
                gap: 8px;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
                border: 1px solid #9333ea;
                z-index: 100000;
                animation: oopToastSlide 0.3s cubic-bezier(0.16, 1, 0.3, 1);
            }

            @media (max-width: 640px) {
                .oop-header {
                    padding: 18px 18px 12px 52px;
                }
                .oop-title {
                    font-size: 17.5px;
                }
                .oop-body {
                    padding: 14px 16px;
                }
                .oop-footer {
                    padding: 12px 16px 16px 16px;
                }
                .oop-btn-row {
                    flex-direction: column;
                    width: 100%;
                }
                .oop-btn-primary, .oop-btn-secondary {
                    width: 100%;
                }
            }
        `;
        document.head.appendChild(styleEl);
    }

    function showToast(message, emoji) {
        const existing = document.querySelector('.oop-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = 'oop-toast no-invert';
        toast.innerHTML = `<span>${emoji || '✅'}</span><span>${message}</span>`;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 3000);
    }

    function copyCourseLink(btnElement) {
        const handleSuccess = () => {
            showToast('הקישור הועתק ללוח: ' + COURSE_URL, '📋');
            if (btnElement) {
                const origHtml = btnElement.innerHTML;
                btnElement.classList.add('oop-btn-success');
                btnElement.innerHTML = '<span>✓</span><span>הקישור הועתק!</span>';
                setTimeout(() => {
                    btnElement.classList.remove('oop-btn-success');
                    btnElement.innerHTML = origHtml;
                }, 2200);
            }
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(COURSE_URL).then(handleSuccess).catch(() => {
                fallbackCopy(COURSE_URL, handleSuccess);
            });
        } else {
            fallbackCopy(COURSE_URL, handleSuccess);
        }
    }

    function fallbackCopy(text, callback) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.top = '-9999px';
        textArea.style.left = '-9999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
            if (callback) callback();
        } catch (e) {
            showToast('הקישור הישיר: ' + text, '🔗');
        }
        document.body.removeChild(textArea);
    }

    function removeWelcomeModal() {
        if (activeWelcomeEscHandler) {
            document.removeEventListener('keydown', activeWelcomeEscHandler);
            activeWelcomeEscHandler = null;
        }
        const existing = document.getElementById('oop-welcome-backdrop');
        if (existing) existing.remove();
    }

    function removeShareModal() {
        if (activeShareEscHandler) {
            document.removeEventListener('keydown', activeShareEscHandler);
            activeShareEscHandler = null;
        }
        const existing = document.getElementById('oop-share-backdrop');
        if (existing) existing.remove();
    }

    function createWelcomeModal() {
        try { localStorage.setItem(STORAGE_KEYS.WELCOME_SHOWN, 'true'); } catch (e) {}

        injectStyles();
        removeWelcomeModal();

        const backdrop = document.createElement('div');
        backdrop.id = 'oop-welcome-backdrop';
        backdrop.className = 'oop-backdrop no-invert';

        backdrop.innerHTML = `
            <div class="oop-modal-card welcome-size" role="dialog" aria-modal="true" aria-labelledby="oop-welcome-title">
                <button type="button" class="oop-close-btn" id="oop-welcome-close-x" aria-label="סגור חלון">✕</button>

                <div class="oop-header">
                    <div class="oop-badge">
                        <span>🐭</span>
                        <span>מדריך התמצאות ולמידה בקורס</span>
                    </div>
                    <h2 class="oop-title" id="oop-welcome-title">תכנות מונחה עצמים (20906)</h2>
                    <p class="oop-subtitle">מפת האתר העדכנית: פרקי הלימוד, סימולציות אינטראקטיביות, תרגול ומאגרי בחינות</p>
                </div>

                <div class="oop-body">
                    <div class="oop-guide-card">
                        <div class="oop-guide-title">
                            <span>🧭</span>
                            <span>ברוכים הבאים! איך מפיקים את המקסימום מהאתר:</span>
                        </div>
                        <p class="oop-guide-text">
                            כל אחד מ-5 הכלים והמרכזים מטה סגור ומסודר לנוחיותכם. לחצו על כל סעיף כדי לפתוח פירוט מלא ולקפוץ ישר לחלק הרלוונטי באתר:
                        </p>
                    </div>

                    <div class="oop-acc-container">
                        <!-- פריט 1 (סגור בהתחלה) -->
                        <div class="oop-acc-item" id="oop-acc-1">
                            <button type="button" class="oop-acc-header" onclick="window.__oopToggleAcc(1)">
                                <div class="oop-acc-header-left">
                                    <div class="oop-acc-icon">📚</div>
                                    <div class="oop-acc-header-text">
                                        <div class="oop-acc-name">1. יחידה 0, 9 פרקי הליבה ו-3 מצבי הלימוד</div>
                                        <div class="oop-acc-snippet">יחידת מבוא (0_intro.html) + 9 פרקים ב-Smalltalk ו-Squeak עם בורר מעמיק/בסיסי/מהיר</div>
                                    </div>
                                </div>
                                <div class="oop-acc-chevron">▼</div>
                            </button>
                            <div class="oop-acc-content">
                                <div class="oop-acc-desc">
                                    מסלול למידה מובנה מיחידת הפתיחה <a href="0_intro.html" style="color: #9333ea; font-weight: 700; text-decoration: underline;">0_intro.html</a> ועד <strong>9 פרקי הליבה</strong> (<code>20906_1.html</code>–<code>20906_9.html</code>):
                (1) יסודות Pure OOP והמושג "עצם", (2) Squeak ופרויקט Quinto, (3) תחביר Smalltalk וסוגי הודעות, (4) מתודות, פרימיטיבים, בלוקים ו-SUnit, (5) מחלקה, הורשה, Traits ו-Method Lookup, (6) היררכיות הליבה ואוספים (Collections), (7) תכנון מבוזר וחידת 8 המלכות, (8) Morphic GUI, ו-(9) מודל 5 הרמות של Metaclass ורפלקציה.
                <div style="background: #faf5ff; border: 1.5px solid #e9d5ff; border-radius: 12px; padding: 10px 14px; margin-top: 8px;">
                    <strong style="color: #7e22ce; font-size: 13px; display: block; margin-bottom: 4px;">🎚️ 3 מצבי הלימוד בראש סרגל הצד:</strong>
                    <span style="font-size: 12.5px; color: #1e293b;"><strong>📚 מעמיק</strong> (לימוד מלא והדגמות קוד) • <strong>📖 בסיסי</strong> (הגדרות ליבה וטבלאות לממ"נים) • <strong>⚡ מהיר</strong> (ריענון זריז למבחן).</span>
                </div>
                                </div>
                                <div class="oop-acc-tags">
                                    <span class="oop-tag">יחידה 0 + 9 פרקים</span>
                                    <span class="oop-tag">Smalltalk & Squeak</span>
                                    <span class="oop-tag">3 מצבי לימוד</span>
                                </div>
                                <a href="20906_1.html" class="oop-acc-action-btn">
                                    <span>כניסה לפרק 1: יסודות ה-OOP</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>

                        <!-- פריט 2 (סגור בהתחלה) -->
                        <div class="oop-acc-item" id="oop-acc-2">
                            <button type="button" class="oop-acc-header" onclick="window.__oopToggleAcc(2)">
                                <div class="oop-acc-header-left">
                                    <div class="oop-acc-icon">🌊</div>
                                    <div class="oop-acc-header-text">
                                        <div class="oop-acc-name">2. סימולציות ומעבדות גרפיות חיות</div>
                                        <div class="oop-acc-snippet">סימולטור Method Lookup (self מול super), עצי מטה-מחלקות, 8 המלכות ו-Morphic</div>
                                    </div>
                                </div>
                                <div class="oop-acc-chevron">▼</div>
                            </button>
                            <div class="oop-acc-content">
                                <div class="oop-acc-desc">
                                    מעבדות אינטראקטיביות המשולבות בתוך פרקי הקורס:
                <ul style="margin: 6px 0; padding-right: 18px; line-height: 1.6; font-size: 12.5px; color: #1e293b;">
                    <li><strong>🎯 מה מודגם בקורס:</strong> מנגנון Method Lookup (ההבדל הקריטי בין <code>self</code> ל-<code>super</code> במעלה עץ ההורשה), עצי 5 הרמות של Metaclass, פתרון חידת 8 המלכות ב-Backtracking, וסביבות Smalltalk ו-Morphic.</li>
                    <li><strong>💡 איך לעבוד איתן:</strong> הריצו את סימולטור ההודעות צעד-אחר-צעד ונסו מחלקות-אב וירושות שונות כדי לא ליפול במלכודות Dispatch בבחינה.</li>
                </ul>
                                </div>
                                <div class="oop-acc-tags">
                                    <span class="oop-tag">self מול super</span>
                                    <span class="oop-tag">עצי Metaclass</span>
                                    <span class="oop-tag">8 המלכות ו-Morphic</span>
                                </div>
                                <a href="20906_1.html" class="oop-acc-action-btn">
                                    <span>למעבדות בפרק הראשון</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>

                        <!-- פריט 3 (סגור בהתחלה) -->
                        <div class="oop-acc-item" id="oop-acc-3">
                            <button type="button" class="oop-acc-header" onclick="window.__oopToggleAcc(3)">
                                <div class="oop-acc-header-left">
                                    <div class="oop-acc-icon">🎯</div>
                                    <div class="oop-acc-header-text">
                                        <div class="oop-acc-name">3. שאלות ❓, שאלות אמריקאיות וכרטיסיות 3D</div>
                                        <div class="oop-acc-snippet">שאלות הכוונה ❓ בסרגל הצד, אמריקאיות עם ניתוח מסיחים וכרטיסיות שינון 3D בכל פרק</div>
                                    </div>
                                </div>
                                <div class="oop-acc-chevron">▼</div>
                            </button>
                            <div class="oop-acc-content">
                                <div class="oop-acc-desc">
                                    מערך תרגול ושינון בכל אחד מתשעת הפרקים:
                <ul style="margin: 6px 0; padding-right: 18px; line-height: 1.6; font-size: 12.5px; color: #1e293b;">
                    <li><strong>❓ שאלות הכוונה ותרגול בסרגל הצד:</strong> לחצו על ❓ ליד תתי-הפרקים כדי לבחון שליפה עצמית מיד בתום הקריאה.</li>
                    <li><strong>🧠 אמריקאיות וניתוח מסיחים:</strong> שאלות רב-ברירה עם משוב מיידי והסבר מנומק על כל מסיח.</li>
                    <li><strong>🃏 כרטיסיות 3D וצ'יט-שיט בכל פרק:</strong> מילון מושגים אינטראקטיבי בכרטיסיות מתהפכות לחזרה מהירה על תחביר והיררכיות.</li>
                </ul>
                                </div>
                                <div class="oop-acc-tags">
                                    <span class="oop-tag">שאלות ❓</span>
                                    <span class="oop-tag">אמריקאיות וניתוח מסיחים</span>
                                    <span class="oop-tag">כרטיסיות 3D</span>
                                </div>
                                <a href="20906_1.html" class="oop-acc-action-btn">
                                    <span>לתרגול בפרקים</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>

                        <!-- פריט 4 (סגור בהתחלה) -->
                        <div class="oop-acc-item" id="oop-acc-4">
                            <button type="button" class="oop-acc-header" onclick="window.__oopToggleAcc(4)">
                                <div class="oop-acc-header-left">
                                    <div class="oop-acc-icon">📑</div>
                                    <div class="oop-acc-header-text">
                                        <div class="oop-acc-name">4. מאגר 36 הבחינות, הסבר לכל שורת קוד ו-Google Drive</div>
                                        <div class="oop-acc-snippet">36 מבחנים (116 שאלות, 2014ב–2026ב), הסבר בלחיצה לכל שורת קוד Smalltalk וקישורי דרייב</div>
                                    </div>
                                </div>
                                <div class="oop-acc-chevron">▼</div>
                            </button>
                            <div class="oop-acc-content">
                                <div class="oop-acc-desc">
                                    מאגר בחינות אינטראקטיבי עשיר לבחינה ב-20906:
                <ul style="margin: 6px 0; padding-right: 18px; line-height: 1.6; font-size: 12.5px; color: #1e293b;">
                    <li><strong>📝 36 מבחנים ו-116 שאלות (2014ב–2026ב + מבחני הכנה):</strong> עבודה במצב מיקוד נקי עם פתרון ב-3 שכבות (רמז, שלד, פתרון מלא).</li>
                    <li><strong>💡 הסבר אינטראקטיבי לכל שורת קוד:</strong> לחצו על כל שורה בקוד ה-Smalltalk בבחינות כדי לקבל הסבר מדויק מה קורה בכל ביטוי והודעה.</li>
                    <li><strong>📁 104 קישורי Google Drive:</strong> שאלונים רשמיים, קובצי קוד פתרון ומחברות בחינה אמיתיות עם ציונים.</li>
                </ul>
                                </div>
                                <div class="oop-acc-tags">
                                    <span class="oop-tag">36 מבחנים • 116 שאלות</span>
                                    <span class="oop-tag">הסבר לכל שורת קוד</span>
                                    <span class="oop-tag">104 קישורי Google Drive</span>
                                </div>
                                <a href="exams.html" class="oop-acc-action-btn">
                                    <span>למאגר 36 הבחינות והדרייב</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>

                        <!-- פריט 5 (סגור בהתחלה) -->
                        <div class="oop-acc-item" id="oop-acc-5">
                            <button type="button" class="oop-acc-header" onclick="window.__oopToggleAcc(5)">
                                <div class="oop-acc-header-left">
                                    <div class="oop-acc-icon">📝</div>
                                    <div class="oop-acc-header-text">
                                        <div class="oop-acc-name">5. סיכום הקורס המלא ועוזר AI מובנה</div>
                                        <div class="oop-acc-snippet">מחברת סיכום דיגיטלית עם מרקרים לכל 9 פרקי הליבה + עוזר AI זמין בכל דף</div>
                                    </div>
                                </div>
                                <div class="oop-acc-chevron">▼</div>
                            </button>
                            <div class="oop-acc-content">
                                <div class="oop-acc-desc">
                                    כלי החזרה המסכמים לבחינה:
                <ul style="margin: 6px 0; padding-right: 18px; line-height: 1.6; font-size: 12.5px; color: #1e293b;">
                    <li><strong>📝 סיכום הקורס המלא (<a href="summary.html" style="color: #9333ea; font-weight: 700; text-decoration: underline;">summary.html</a>):</strong> מחברת דיגיטלית עם מרקרים פסטליים וטבלאות השוואה המרכזת את כל 9 פרקי הליבה.</li>
                    <li><strong>🤖 עוזר AI מובנה:</strong> פועל בכל עמודי הקורס ועונה על שאלות ב-Smalltalk, Squeak, Collections ו-Metaclasses.</li>
                </ul>
                                </div>
                                <div class="oop-acc-tags">
                                    <span class="oop-tag">סיכום 9 הפרקים</span>
                                    <span class="oop-tag">מחברת עם מרקרים</span>
                                    <span class="oop-tag">עוזר AI מובנה</span>
                                </div>
                                <a href="summary.html" class="oop-acc-action-btn">
                                    <span>לסיכום הקורס המלא</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="oop-footer">
                    <div class="oop-footer-notice">
                        💬 מכירים חברים שלומדים את הקורס? נשמח שתשתפו אותם בקישור הישיר לאתר.
                    </div>
                    <div class="oop-btn-row">
                        <button type="button" class="oop-btn-secondary" id="oop-welcome-copy-btn">
                            📋 העתקת קישור לאתר
                        </button>
                        <button type="button" class="oop-btn-primary" id="oop-welcome-start-btn">
                            🚀 הבנתי, בואו נתחיל
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(backdrop);

        const closeBtnX = document.getElementById('oop-welcome-close-x');
        const startBtn = document.getElementById('oop-welcome-start-btn');
        const copyBtn = document.getElementById('oop-welcome-copy-btn');

        if (closeBtnX) closeBtnX.addEventListener('click', window.closeCourseWelcomeModal);
        if (startBtn) startBtn.addEventListener('click', window.closeCourseWelcomeModal);
        if (copyBtn) {
            copyBtn.addEventListener('click', function () {
                copyCourseLink(this);
            });
        }

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) window.closeCourseWelcomeModal();
        });

        activeWelcomeEscHandler = (e) => {
            if (e.key === 'Escape') window.closeCourseWelcomeModal();
        };
        document.addEventListener('keydown', activeWelcomeEscHandler);
    }

    function createShareModal() {
        injectStyles();
        removeShareModal();

        const backdrop = document.createElement('div');
        backdrop.id = 'oop-share-backdrop';
        backdrop.className = 'oop-backdrop no-invert';

        backdrop.innerHTML = `
            <div class="oop-modal-card share-size" role="dialog" aria-modal="true" aria-labelledby="oop-share-title">
                <button type="button" class="oop-close-btn" id="oop-share-close-x" aria-label="סגור חלון">✕</button>

                <div class="oop-header">
                    <div class="oop-badge">
                        <span>💙</span>
                        <span>לומדים ונהנים? עוזרים גם לחברים!</span>
                    </div>
                    <h2 class="oop-title" id="oop-share-title">נהנים מהלימוד בתכנות מונחה עצמים? שתפו והמליצו! 😊</h2>
                    <p class="oop-subtitle">שיתוף קורס Smalltalk & Squeak (20906) ומאגר הקורסים החינמי</p>
                </div>

                <div class="oop-body">
                    <div class="oop-share-box">
                        <p class="oop-share-text">מאגר הקורסים והסיכומים שלנו מתעדכן באופן שוטף לרווחת הסטודנטים. אם האתר עוזר לכם לשלוט ב-Pure OOP, תחביר Smalltalk, self מול super ומודל המטה-מחלקות — נשמח שתשתפו את הקישור הישיר עם חברים!</p>
                    </div>

                    <div style="background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 14px; padding: 12px 14px; margin-bottom: 14px;">
                        <label for="oop-share-link-input" style="display: block; font-size: 13px; font-weight: 800; color: #0f172a; margin-bottom: 8px;">
                            📋 קישור ישיר לאתר (נטו קישור):
                        </label>
                        <div style="display: flex; gap: 8px; align-items: center;">
                            <input id="oop-share-link-input" type="text" readonly value="https://object-oriented-programming.pages.dev/"
                                style="flex: 1; padding: 9px 12px; border: 1.5px solid #94a3b8; border-radius: 8px; font-size: 12.5px; background: #f8fafc; color: #0f172a; direction: ltr; text-align: left; font-family: monospace; font-weight: 600; outline: none;">
                            <button type="button" class="oop-btn-primary" id="oop-share-copy-btn" style="padding: 9px 15px; font-size: 13px; white-space: nowrap;">
                                <span>📋</span>
                                <span>העתק קישור</span>
                            </button>
                        </div>
                    </div>

                    <div class="oop-share-hub-card">
                        <div style="flex: 1; min-width: 210px;">
                            <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: #166534;">
                                🌐 מחפשים קורסים נוספים במדעי המחשב ומתמטיקה?
                            </h4>
                            <p style="margin: 4px 0 0 0; font-size: 12.5px; color: #15803d; line-height: 1.45;">
                                כל 11 הקורסים בפורטל הראשי: מתמטיקה (אינפי 1–2, ליניארית 1–2), שפות תכנות, OOP, מודלים חישוביים, בינה מלאכותית, מערכות הפעלה, רשתות וסייבר!
                            </p>
                        </div>
                        <a href="https://all-the-courses.pages.dev/" target="_blank" rel="noopener noreferrer" class="oop-hub-btn">
                            <span>למאגר הקורסים הראשי</span>
                            <span>←</span>
                        </a>
                    </div>
                </div>

                <div class="oop-footer">
                    <div class="oop-footer-notice">
                        הכל פתוח וחינמי לחלוטין לטובת כל הסטודנטים באוניברסיטה הפתוחה.
                    </div>
                    <div class="oop-btn-row">
                        <button type="button" class="oop-btn-secondary" id="oop-share-dismiss-btn">
                            סגור חלון
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(backdrop);

        const closeBtnX = document.getElementById('oop-share-close-x');
        const dismissBtn = document.getElementById('oop-share-dismiss-btn');
        const copyBtn = document.getElementById('oop-share-copy-btn');

        if (closeBtnX) closeBtnX.addEventListener('click', window.closeCourseShareModal);
        if (dismissBtn) dismissBtn.addEventListener('click', window.closeCourseShareModal);
        if (copyBtn) {
            copyBtn.addEventListener('click', function () {
                const input = document.getElementById('oop-share-link-input');
                if (input) {
                    input.select();
                    if (input.setSelectionRange) input.setSelectionRange(0, 99999);
                }
                copyCourseLink(this);
            });
        }

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) window.closeCourseShareModal();
        });

        activeShareEscHandler = (e) => {
            if (e.key === 'Escape') window.closeCourseShareModal();
        };
        document.addEventListener('keydown', activeShareEscHandler);
    }

    window.__oopToggleAcc = function (index) {
        const item = document.getElementById(`oop-acc-${index}`);
        if (!item) return;
        const isOpen = item.classList.contains('open');

        document.querySelectorAll('.oop-acc-item').forEach(el => {
            if (el !== item) el.classList.remove('open');
        });

        if (isOpen) {
            item.classList.remove('open');
        } else {
            item.classList.add('open');
        }
    };

    window.showCourseWelcomeModal = function () {
        createWelcomeModal();
    };

    window.closeCourseWelcomeModal = function () {
        try { localStorage.setItem(STORAGE_KEYS.WELCOME_SHOWN, 'true'); } catch (e) {}
        if (activeWelcomeEscHandler) {
            document.removeEventListener('keydown', activeWelcomeEscHandler);
            activeWelcomeEscHandler = null;
        }
        const backdrop = document.getElementById('oop-welcome-backdrop');
        if (!backdrop) return;
        backdrop.style.opacity = '0';
        backdrop.style.transition = 'opacity 0.22s ease';
        setTimeout(() => {
            if (backdrop.parentNode) backdrop.remove();
        }, 220);
    };

    window.showCourseShareModal = function () {
        createShareModal();
    };

    window.closeCourseShareModal = function () {
        try { localStorage.setItem(STORAGE_KEYS.SHARE_LAST_SHOWN, Date.now().toString()); } catch (e) {}
        if (activeShareEscHandler) {
            document.removeEventListener('keydown', activeShareEscHandler);
            activeShareEscHandler = null;
        }
        const backdrop = document.getElementById('oop-share-backdrop');
        if (!backdrop) return;
        backdrop.style.opacity = '0';
        backdrop.style.transition = 'opacity 0.22s ease';
        setTimeout(() => {
            if (backdrop.parentNode) backdrop.remove();
        }, 220);
    };


    function isChromeExtPopupBlocking() {
        try {
            if (window.__chromeExtPopupShownThisLoad === true) return true;
            const extEl = document.getElementById('modal-chrome-extension');
            return !!(extEl && !extEl.classList.contains('hidden'));
        } catch (e) {
            return false;
        }
    }

    function evaluateTriggers() {
        try {
            if (!isMainPage()) return;
            if (!isStorageAvailable()) return;

            const now = Date.now();
            let firstVisitTs = parseInt(localStorage.getItem(STORAGE_KEYS.FIRST_VISIT) || '0', 10);
            if (!firstVisitTs || isNaN(firstVisitTs)) {
                firstVisitTs = now;
                localStorage.setItem(STORAGE_KEYS.FIRST_VISIT, firstVisitTs.toString());
            }

            // מניעת התנגשות: אם הודעת תוסף ה-Chrome מוצגת/מתוכננת בכניסה זו, דחה את המודאל לכניסה הבאה
            if (isChromeExtPopupBlocking()) return;

            const welcomeShown = localStorage.getItem(STORAGE_KEYS.WELCOME_SHOWN) === 'true';

            // תרחיש 1: כניסה ראשונה אי-פעם לעמוד הראשי של האתר בלבד
            if (!welcomeShown) {
                window.__courseModalScheduledThisLoad = true;
                setTimeout(() => {
                    if (isChromeExtPopupBlocking()) return;
                    try { localStorage.setItem(STORAGE_KEYS.WELCOME_SHOWN, 'true'); } catch (e) {}
                    createWelcomeModal();
                }, 800);
                return;
            }

            // תרחיש 2: משתמש חוזר (לאחר 24 שעות ומחזורי כל 5 ימים) - בעמוד הראשי בלבד
            const timeSinceFirstVisit = now - firstVisitTs;
            const lastShareTs = parseInt(localStorage.getItem(STORAGE_KEYS.SHARE_LAST_SHOWN) || '0', 10);

            if (timeSinceFirstVisit >= ONE_DAY_MS) {
                const timeSinceLastShare = now - lastShareTs;
                if (!lastShareTs || isNaN(lastShareTs) || timeSinceLastShare >= FIVE_DAYS_MS) {
                    window.__courseModalScheduledThisLoad = true;
                    setTimeout(() => {
                        if (isChromeExtPopupBlocking()) return;
                        try { localStorage.setItem(STORAGE_KEYS.SHARE_LAST_SHOWN, Date.now().toString()); } catch (e) {}
                        createShareModal();
                    }, 1200);
                }
            }
        } catch (e) {
            console.error('[oopModals] Error evaluating triggers:', e);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', evaluateTriggers);
    } else {
        evaluateTriggers();
    }
})();
