
    (() => {
      'use strict';

      /* ======================================================================
         ۱. موتور اعداد فارسی/انگلیسی، جداکننده هزارگان و تبدیل زنده ریال/تومان
         ====================================================================== */
      const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
      const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

      const Num = {
        toLatin(str) {
          if (str === null || str === undefined) return '';
          let s = String(str);
          for (let i = 0; i < 10; i++) {
            s = s.replace(new RegExp(FA_DIGITS[i], 'g'), String(i));
            s = s.replace(new RegExp(AR_DIGITS[i], 'g'), String(i));
          }
          return s;
        },

        toDisplayDigits(str) {
          if (str === null || str === undefined) return '';
          const latin = this.toLatin(str);
          const mode = (DB && DB.state && DB.state.settings && DB.state.settings.digitMode) || 'fa';
          if (mode === 'en') return latin;
          return latin.replace(/\d/g, d => FA_DIGITS[Number(d)]);
        },

        parseAmount(val) {
          if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
          if (!val) return 0;
          const clean = this.toLatin(val).replace(/[^\d.-]/g, '');
          const n = parseFloat(clean);
          return Number.isFinite(n) ? n : 0;
        },

        format(num) {
          const n = Number(num);
          if (!Number.isFinite(n)) return this.toDisplayDigits('0');
          const rounded = Math.round(n * 100) / 100;
          const parts = String(rounded).split('.');
          parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
          return this.toDisplayDigits(parts.join('.'));
        },

        formatText(txt) {
          return this.toDisplayDigits(txt);
        },

        normalizeSearch(txt) {
          return this.toLatin(String(txt || ''))
            .toLowerCase()
            .replace(/ي/g, 'ی')
            .replace(/ك/g, 'ک')
            .trim();
        },

        getCurrency() {
          return (DB && DB.state && DB.state.settings && DB.state.settings.currency) || 'ریال';
        },

        fromBaseRial(rialAmount) {
          const r = Number(rialAmount || 0);
          return this.getCurrency() === 'تومان' ? (r / 10) : r;
        },

        toBaseRial(inputAmount) {
          const v = this.parseAmount(inputAmount);
          return this.getCurrency() === 'تومان' ? Math.round(v * 10) : Math.round(v);
        },

        money(rialAmount, showUnit = true) {
          const dispVal = this.fromBaseRial(rialAmount);
          const formatted = this.format(dispVal);
          return showUnit ? `${formatted} ${this.getCurrency()}` : formatted;
        },

        bindLiveFormat(inputEl) {
          if (!inputEl) return;
          inputEl.addEventListener('input', () => {
            const raw = this.toLatin(inputEl.value).replace(/[^\d.]/g, '');
            if (!raw) {
              inputEl.value = '';
              return;
            }
            const parts = raw.split('.');
            parts[0] = parts[0].replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            const joined = parts.length > 1 ? `${parts[0]}.${parts[1].slice(0, 2)}` : parts[0];
            inputEl.value = this.toDisplayDigits(joined);
          });
        },

        renderMoneyInput(id, initialRialValue = 0, required = false, placeholder = '0') {
          const dispVal = initialRialValue ? this.format(this.fromBaseRial(initialRialValue)) : '';
          return `
            <div class="money-input-wrap">
              <input
                type="text"
                inputmode="decimal"
                id="${id}"
                class="form-control money-live-field"
                value="${dispVal}"
                placeholder="${this.toDisplayDigits(placeholder)}"
                ${required ? 'required' : ''}
              />
              <span class="money-unit-suffix">${this.getCurrency()}</span>
            </div>
          `;
        }
      };

      // نمایش ارقام فارسی در تمام کادرهای جست‌وجو؛ منطق جست‌وجو با Num.normalizeSearch ارقام را داخلی‌سازی می‌کند.
      document.addEventListener('input', (event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement)) return;
        const isSearchField = input.type === 'search' || /Search$/.test(input.id || '') || (input.placeholder || '').includes('جستجو');
        if (!isSearchField) return;
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const persianDigits = input.value.replace(/[0-9٠-٩]/g, digit => {
          const latinDigit = digit >= '٠' && digit <= '٩' ? String(digit.charCodeAt(0) - 1632) : digit;
          return FA_DIGITS[Number(latinDigit)];
        });
        if (persianDigits !== input.value) {
          input.value = persianDigits;
          if (start !== null && end !== null) input.setSelectionRange(start, end);
        }
      }, true);

      // ورود دستی تاریخ شمسی در تمام فیلدها: ارقام فارسی و محدودیت روز/ماه/سال.
      document.addEventListener('input', (event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || !input.classList.contains('jalali-date-input')) return;
        const raw = input.value.replace(/[۰-۹٠-٩]/g, ch => {
          const n = ch >= '٠' && ch <= '٩' ? ch.charCodeAt(0) - 1632 : ch.charCodeAt(0) - 1776;
          return String(n);
        }).replace(/[^0-9]/g, '').slice(0, 8);
        let year = raw.slice(0, 4);
        if (year.length === 4 && Number(year) < 1000) year = '1000';
        let month = raw.slice(4, 6);
        let day = raw.slice(6, 8);
        if (month.length === 2) {
          const m = Number(month);
          if (m < 1) month = '01';
          else if (m > 12) month = '12';
        }
        if (day.length === 2) {
          const d = Number(day);
          if (d < 1) day = '01';
          else if (d > 31) day = '31';
        }
        let formatted = year;
        if (raw.length > 4) formatted += '/' + month;
        if (raw.length > 6) formatted += '/' + day;
        input.value = formatted.replace(/[0-9]/g, d => FA_DIGITS[Number(d)]);
      }, true);

      // قالب‌بندی زنده مبالغ فیلتر: ارقام فارسی و جداکننده سه‌رقمی.
      document.addEventListener('input', (event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || !input.classList.contains('amount-range-input') && !['jrFromAmount','jrToAmount'].includes(input.id)) return;
        const raw = Num.toLatin(input.value).replace(/[^0-9.]/g, '');
        if (!raw) { input.value = ''; return; }
        const parts = raw.split('.');
        parts[0] = parts[0].replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        input.value = parts.slice(0,2).join('.').replace(/\d/g, d => FA_DIGITS[Number(d)]);
      }, true);

      /* ======================================================================
         ۲. موتور کامل تقویم شمسی واقعی (تبدیل میلادی ↔ جلالی + انتخاب‌گر ماه/سال)
         ====================================================================== */
      const JALALI_MONTHS = [
        'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
        'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
      ];
      const JALALI_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

      const Jalali = {
        gregorianToJalali(gy, gm, gd) {
          const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
          let jy = (gy <= 1600) ? 0 : 979;
          gy -= (gy <= 1600) ? 621 : 1600;
          const gy2 = (gm > 2) ? (gy + 1) : gy;
          let days = (365 * gy) + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) +
                     Math.floor((gy2 + 399) / 400) - 80 + gd + g_d_m[gm - 1];
          jy += 33 * Math.floor(days / 12053);
          days %= 12053;
          jy += 4 * Math.floor(days / 1461);
          days %= 1461;
          jy += Math.floor((days - 1) / 365);
          if (days > 365) days = (days - 1) % 365;
          const jm = (days < 186) ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
          const jd = 1 + ((days < 186) ? (days % 31) : ((days - 186) % 30));
          return { jy, jm, jd };
        },

        jalaliToGregorian(jy, jm, jd) {
          let gy = (jy <= 979) ? 621 : 1600;
          jy -= (jy <= 979) ? 0 : 979;
          let days = (365 * jy) + (Math.floor(jy / 33) * 8) + Math.floor(((jy % 33) + 3) / 4) +
                     78 + jd + ((jm < 7) ? (jm - 1) * 31 : ((jm - 7) * 30) + 186);
          gy += 400 * Math.floor(days / 146097);
          days %= 146097;
          if (days > 36524) {
            gy += 100 * Math.floor(--days / 36524);
            days %= 36524;
            if (days >= 365) days++;
          }
          gy += 4 * Math.floor(days / 1461);
          days %= 1461;
          gy += Math.floor((days - 1) / 365);
          if (days > 365) days = (days - 1) % 365;
          let gd = days + 1;
          const sal_a = [0, 31, ((gy % 4 === 0 && gy % 100 !== 0) || (gy % 400 === 0)) ? 29 : 28,
                         31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
          let gm = 1;
          for (; gm <= 12; gm++) {
            const v = sal_a[gm];
            if (gd <= v) break;
            gd -= v;
          }
          return { gy, gm, gd };
        },

        isLeap(jy) {
          const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
                          1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
          let jp = breaks[0], jump = 0;
          for (let i = 1; i < breaks.length; i++) {
            const jm = breaks[i];
            jump = jm - jp;
            if (jy < jm) break;
            jp = jm;
          }
          let n = jy - jp;
          if (jump - n < 6) n = n - jump + Math.floor((jump + 4) / 33) * 33;
          let leap = (((n + 1) % 33) - 1) % 4;
          if (leap === -1) leap = 4;
          return leap === 0;
        },

        monthLength(jy, jm) {
          if (jm <= 6) return 31;
          if (jm <= 11) return 30;
          return this.isLeap(jy) ? 30 : 29;
        },

        todayParts() {
          const d = new Date();
          return this.gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
        },

        todayStr() {
          const t = this.todayParts();
          return `${t.jy}/${String(t.jm).padStart(2, '0')}/${String(t.jd).padStart(2, '0')}`;
        },

        nowTimeStr() {
          const d = new Date();
          return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
        },

        parse(str) {
          if (!str) return null;
          const clean = Num.toLatin(str).trim().replace(/-/g, '/');
          const m = clean.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
          if (!m) return null;
          const jy = parseInt(m[1], 10);
          const jm = parseInt(m[2], 10);
          const jd = parseInt(m[3], 10);
          if (jy < 1000 || jy > 9999 || jm < 1 || jm > 12) return null;
          const maxD = this.monthLength(jy, jm);
          if (jd < 1 || jd > maxD) return null;
          return { jy, jm, jd };
        },

        normalize(str) {
          const p = this.parse(str);
          if (!p) return '';
          return `${p.jy}/${String(p.jm).padStart(2, '0')}/${String(p.jd).padStart(2, '0')}`;
        },

        compare(d1, d2) {
          const n1 = this.normalize(d1);
          const n2 = this.normalize(d2);
          if (!n1 && !n2) return 0;
          if (!n1) return -1;
          if (!n2) return 1;
          return n1.localeCompare(n2);
        },

        diffDays(fromStr, toStr) {
          const p1 = this.parse(fromStr);
          const p2 = this.parse(toStr);
          if (!p1 || !p2) return 0;
          const g1 = this.jalaliToGregorian(p1.jy, p1.jm, p1.jd);
          const g2 = this.jalaliToGregorian(p2.jy, p2.jm, p2.jd);
          const t1 = Date.UTC(g1.gy, g1.gm - 1, g1.gd);
          const t2 = Date.UTC(g2.gy, g2.gm - 1, g2.gd);
          return Math.round((t2 - t1) / 86400000);
        },

        addDays(jalaliStr, daysToAdd) {
          const p = this.parse(jalaliStr) || this.todayParts();
          const g = this.jalaliToGregorian(p.jy, p.jm, p.jd);
          const dt = new Date(Date.UTC(g.gy, g.gm - 1, g.gd));
          dt.setUTCDate(dt.getUTCDate() + Number(daysToAdd || 0));
          const j = this.gregorianToJalali(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
          return `${j.jy}/${String(j.jm).padStart(2, '0')}/${String(j.jd).padStart(2, '0')}`;
        },

        isInRange(targetDate, fromDate, toDate) {
          const t = this.normalize(targetDate);
          if (!t) return true;
          const f = this.normalize(fromDate);
          const e = this.normalize(toDate);
          if (f && t < f) return false;
          if (e && t > e) return false;
          return true;
        },

        getDefaultRange() {
          const today = this.todayStr();
          const bStart = DB.activeBuilding()?.startDate;
          const fromDate = bStart || `${this.todayParts().jy}/01/01`;
          return { fromDate, toDate: today };
        },

        renderField(id, value = '', required = false) {
          const normVal = value ? this.normalize(value) : this.todayStr();
          return `
            <div class="jalali-field-wrap">
              <input
                type="text"
                id="${id}"
                class="form-control jalali-date-input"
                value="${String(normVal).replace(/\d/g, d => FA_DIGITS[Number(d)])}"
                placeholder="۱۴۰۵/۰۹/۱۲"
                maxlength="10"
                ${required ? 'required' : ''}
              />
              <button
                type="button"
                class="jalali-cal-btn"
                title="انتخاب از تقویم شمسی"
                aria-label="باز کردن تقویم شمسی"
                onclick="Jalali.openPicker('${id}', event)"
              >📅</button>
            </div>
          `;
        },

        renderRangeFilter(prefix, onChangeFnName) {
          const def = this.getDefaultRange();
          return `
            <div class="date-range-bar">
              <div class="date-range-item">
                <label>از تاریخ (شمسی)</label>
                ${this.renderField(`${prefix}FromDate`, def.fromDate)}
              </div>
              <div class="date-range-item">
                <label>تا تاریخ (شمسی)</label>
                ${this.renderField(`${prefix}ToDate`, def.toDate)}
              </div>
              <button type="button" class="btn btn-teal btn-sm" onclick="${onChangeFnName}()">اعمال بازه</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="Jalali.resetRange('${prefix}', ${onChangeFnName})">کل دوره</button>
            </div>
          `;
        },

        resetRange(prefix, cb) {
          const fEl = document.getElementById(`${prefix}FromDate`);
          const tEl = document.getElementById(`${prefix}ToDate`);
          if (fEl) fEl.value = '';
          if (tEl) tEl.value = '';
          if (typeof cb === 'function') cb();
        },

        bindRangeEvents(prefix, cb) {
          [`${prefix}FromDate`, `${prefix}ToDate`].forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('change', () => {
              const norm = this.normalize(el.value);
              if (norm) el.value = norm.replace(/[0-9]/g, d => FA_DIGITS[Number(d)]);
              cb();
            });
          });
        },

        activePopup: null,

        closePicker() {
          if (this.activePopup) {
            this.activePopup.remove();
            this.activePopup = null;
          }
        },

        openPicker(inputId, ev) {
          if (ev) ev.stopPropagation();
          this.closePicker();
          const inputEl = document.getElementById(inputId);
          if (!inputEl) return;

          const parsed = this.parse(inputEl.value) || this.todayParts();
          let viewYear = parsed.jy;
          let viewMonth = parsed.jm;
          const selectedIso = this.normalize(inputEl.value);
          const todayIso = this.todayStr();

          const popup = document.createElement('div');
          popup.className = 'jalali-picker-popup';
          popup.onclick = (e) => e.stopPropagation();

          const renderCalendar = () => {
            const daysInMonth = this.monthLength(viewYear, viewMonth);
            const gFirst = this.jalaliToGregorian(viewYear, viewMonth, 1);
            const jsDay = new Date(gFirst.gy, gFirst.gm - 1, gFirst.gd).getDay();
            const firstWeekday = (jsDay + 1) % 7;

            let yearOptions = '';
            for (let y = 1380; y <= 1430; y++) {
              yearOptions += `<option value="${y}" ${y === viewYear ? 'selected' : ''}>${Num.toDisplayDigits(y)}</option>`;
            }
            let monthOptions = JALALI_MONTHS.map((mName, idx) =>
              `<option value="${idx + 1}" ${(idx + 1) === viewMonth ? 'selected' : ''}>${mName}</option>`
            ).join('');

            let cells = '';
            for (let i = 0; i < firstWeekday; i++) {
              cells += `<button type="button" class="jalali-day-btn" disabled></button>`;
            }
            for (let d = 1; d <= daysInMonth; d++) {
              const iso = `${viewYear}/${String(viewMonth).padStart(2, '0')}/${String(d).padStart(2, '0')}`;
              const wd = (firstWeekday + d - 1) % 7;
              const cls = [
                'jalali-day-btn',
                iso === todayIso ? 'today' : '',
                iso === selectedIso ? 'selected' : '',
                wd === 6 ? 'friday' : ''
              ].filter(Boolean).join(' ');
              cells += `<button type="button" class="${cls}" data-iso="${iso}">${Num.toDisplayDigits(d)}</button>`;
            }

            popup.innerHTML = `
              <div class="jalali-picker-header">
                <button type="button" class="btn btn-outline btn-sm" id="calPrevMonth" title="ماه قبل">›</button>
                <div style="display:flex;gap:4px;flex:1;">
                  <select id="calMonthSel" class="form-control" style="padding:4px 6px;font-size:12px;">${monthOptions}</select>
                  <select id="calYearSel" class="form-control" style="padding:4px 6px;font-size:12px;">${yearOptions}</select>
                </div>
                <button type="button" class="btn btn-outline btn-sm" id="calNextMonth" title="ماه بعد">‹</button>
              </div>
              <div class="jalali-weekdays">
                ${JALALI_WEEKDAYS_SHORT.map(w => `<div>${w}</div>`).join('')}
              </div>
              <div class="jalali-days-grid">${cells}</div>
              <div style="display:flex;justify-content:space-between;margin-top:8px;padding-top:6px;border-top:1px solid var(--border-color);">
                <button type="button" class="btn btn-teal btn-sm" id="calTodayBtn">امروز (${Num.toDisplayDigits(todayIso)})</button>
                <button type="button" class="btn btn-outline btn-sm" id="calCloseBtn">بستن</button>
              </div>
            `;

            popup.querySelector('#calPrevMonth').onclick = () => {
              viewMonth--;
              if (viewMonth < 1) { viewMonth = 12; viewYear--; }
              renderCalendar();
            };
            popup.querySelector('#calNextMonth').onclick = () => {
              viewMonth++;
              if (viewMonth > 12) { viewMonth = 1; viewYear++; }
              renderCalendar();
            };
            popup.querySelector('#calMonthSel').onchange = (e) => {
              viewMonth = parseInt(e.target.value, 10);
              renderCalendar();
            };
            popup.querySelector('#calYearSel').onchange = (e) => {
              viewYear = parseInt(e.target.value, 10);
              renderCalendar();
            };
            popup.querySelector('#calTodayBtn').onclick = () => {
              inputEl.value = todayIso.replace(/[0-9]/g, d => FA_DIGITS[Number(d)]);
              inputEl.dispatchEvent(new Event('change', { bubbles: true }));
              this.closePicker();
            };
            popup.querySelector('#calCloseBtn').onclick = () => this.closePicker();

            popup.querySelectorAll('.jalali-day-btn[data-iso]').forEach(btn => {
              btn.onclick = () => {
                inputEl.value = btn.getAttribute('data-iso').replace(/[0-9]/g, d => FA_DIGITS[Number(d)]);
                inputEl.dispatchEvent(new Event('change', { bubbles: true }));
                this.closePicker();
              };
            });
          };

          renderCalendar();
          document.body.appendChild(popup);
          this.activePopup = popup;

          const rect = inputEl.getBoundingClientRect();
          const popW = 280;
          const popH = 310;
          let left = rect.left;
          if (left + popW > window.innerWidth - 10) left = window.innerWidth - popW - 10;
          if (left < 10) left = 10;
          let top = rect.bottom + 4;
          if (top + popH > window.innerHeight - 10) top = Math.max(10, rect.top - popH - 4);
          popup.style.left = `${left}px`;
          popup.style.top = `${top}px`;
        }
      };

      /* ======================================================================
         ۳. موتور مدیریت ضمائم و نمایش محتوای واقعی فایل‌ها
         ====================================================================== */
      const Attachments = {
        async readFilesFromInput(inputId) {
          const inp = document.getElementById(inputId);
          if (!inp || !inp.files || inp.files.length === 0) return [];
          const results = [];
          for (let i = 0; i < inp.files.length; i++) {
            const file = inp.files[i];
            const dataUrl = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            results.push({
              id: DB.uid('att'),
              name: file.name,
              type: file.type || this.inferMime(file.name),
              size: file.size,
              dataUrl
            });
          }
          return results;
        },

        inferMime(name = '') {
          const ext = name.split('.').pop().toLowerCase();
          const map = {
            jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml',
            pdf: 'application/pdf',
            doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            csv: 'text/csv', txt: 'text/plain'
          };
          return map[ext] || 'application/octet-stream';
        },

        renderList(list = []) {
          if (!Array.isArray(list) || list.length === 0) {
            return `<span style="color:var(--text-muted);font-size:11.5px;">بدون پیوست</span>`;
          }
          return `<div style="display:flex;flex-wrap:wrap;gap:5px;">` +
            list.map((att, idx) => {
              const payload = encodeURIComponent(JSON.stringify(att));
              return `
                <button
                  type="button"
                  class="btn btn-outline btn-sm"
                  style="padding:3px 8px;font-size:11.2px;"
                  onclick="Attachments.openViewer(decodeURIComponent('${payload}'))"
                >📎 ${UI.esc(att.name || `پیوست ${idx + 1}`)}</button>
              `;
            }).join('') +
            `</div>`;
        },

        openViewer(attJson) {
          let att;
          try {
            att = typeof attJson === 'string' ? JSON.parse(attJson) : attJson;
          } catch (_) {
            return UI.toast('خطا در باز کردن فایل پیوست', 'error');
          }
          if (!att || !att.dataUrl) {
            return UI.toast('محتوای فایل یافت نشد.', 'error');
          }

          const mime = (att.type || '').toLowerCase();
          const lowerName = (att.name || '').toLowerCase();
          let bodyHtml = '';

          if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(lowerName)) {
            bodyHtml = `
              <div style="text-align:center;background:var(--bg-subtle);padding:12px;border-radius:10px;">
                <img src="${att.dataUrl}" alt="${UI.esc(att.name)}" style="max-width:100%;max-height:70vh;border-radius:8px;box-shadow:var(--shadow-sm);" />
              </div>
            `;
          } else if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
            bodyHtml = `
              <iframe src="${att.dataUrl}" title="${UI.esc(att.name)}" style="width:100%;height:70vh;border:1px solid var(--border-color);border-radius:8px;"></iframe>
            `;
          } else if (mime.startsWith('text/') || /\.(txt|csv|json)$/i.test(lowerName)) {
            let decodedText = '';
            try {
              const base64Part = att.dataUrl.split(',')[1] || '';
              decodedText = decodeURIComponent(escape(atob(base64Part)));
            } catch (_) {
              decodedText = 'امکان نمایش متنی مستقیم فایل وجود ندارد؛ از دکمه دانلود فایل استفاده کنید.';
            }
            if (lowerName.endsWith('.csv')) {
              const rows = decodedText.split(/\r?\n/).filter(Boolean).map(r => r.split(','));
              bodyHtml = `
                <div class="table-wrap">
                  <table>
                    <tbody>
                      ${rows.map(cols => `<tr>${cols.map(c => `<td>${UI.esc(c)}</td>`).join('')}</tr>`).join('')}
                    </tbody>
                  </table>
                </div>
              `;
            } else {
              bodyHtml = `
                <pre style="white-space:pre-wrap;background:var(--bg-subtle);padding:14px;border-radius:8px;max-height:65vh;overflow:auto;font-family:inherit;">${UI.esc(decodedText)}</pre>
              `;
            }
          } else {
            bodyHtml = `
              <div class="card" style="text-align:center;padding:24px;">
                <p style="font-size:15px;font-weight:700;margin-bottom:8px;">فایل سند: ${UI.esc(att.name)}</p>
                <p style="color:var(--text-muted);font-size:12.5px;margin-bottom:16px;">برای باز کردن مستقیم روی دکمه دانلود زیر کلیک کنید.</p>
                <a href="${att.dataUrl}" download="${UI.esc(att.name)}" class="btn btn-teal">دانلود و باز کردن فایل</a>
              </div>
            `;
          }

          UI.openModal(`نمایش ضمیمه: ${att.name}`, bodyHtml, `
            <a href="${att.dataUrl}" download="${UI.esc(att.name)}" class="btn btn-outline">دانلود فایل</a>
            <button type="button" class="btn btn-primary" onclick="UI.closeModal()">بستن</button>
          `, true);
        }
      };

      /* ======================================================================
         ۴. سیستم شماره‌گذاری یکتا و اتمیک اسناد و رکوردها + دفتر اصلاحات
         ====================================================================== */
      const RECORD_PREFIX_MAP = {
        receipts: { prefix: 'D', label: 'دریافت' },
        payments: { prefix: 'P', label: 'پرداخت' },
        charges: { prefix: 'CH', label: 'شارژ' },
        expenses: { prefix: 'E', label: 'هزینه و فاکتور' },
        transfers: { prefix: 'J', label: 'انتقال بین حساب‌ها' },
        personTransfers: { prefix: 'PT', label: 'انتقال بدهی و طلب اشخاص' },
        discounts: { prefix: 'AD', label: 'تخفیف و تعدیل' },
        buildings: { prefix: 'BLD', label: 'ساختمان' },
        units: { prefix: 'UNT', label: 'واحد' },
        persons: { prefix: 'PRS', label: 'مالک و مستأجر' },
        contractors: { prefix: 'CON', label: 'پیمانکار و فروشنده' },
        accounts: { prefix: 'ACC', label: 'حساب بانکی و صندوق' },
        expenseGroups: { prefix: 'EG', label: 'گروه هزینه' },
        expenseHeads: { prefix: 'EH', label: 'سرفصل هزینه' },
        autoChargePatterns: { prefix: 'PAT', label: 'الگوی شارژ' },
        notices: { prefix: 'NOT', label: 'اطلاعیه‌ها' },
        tasks: { prefix: 'TSK', label: 'وظایف' },
        repairs: { prefix: 'REP', label: 'تعمیرات' },
        documents: { prefix: 'DOC', label: 'اسناد و پیوست‌ها' },
        buildingRules: { prefix: 'RUL', label: 'مصوبات داخلی' }
      };

      const AuditEngine = {
        nextCode(collectionName) {
          if (!DB.state.counters) DB.state.counters = {};
          const meta = RECORD_PREFIX_MAP[collectionName] || { prefix: 'REC', label: 'سایر رکوردها' };
          const cur = Number(DB.state.counters[collectionName] || 0) + 1;
          DB.state.counters[collectionName] = cur;
          return `${meta.prefix}-${cur}`;
        },

        ensureAllRecordCodes() {
          if (!DB.state.counters) DB.state.counters = {};
          if (!Array.isArray(DB.state.auditLogs)) DB.state.auditLogs = [];
          Object.keys(RECORD_PREFIX_MAP).forEach(col => {
            const arr = DB.state[col];
            if (!Array.isArray(arr)) return;
            const meta = RECORD_PREFIX_MAP[col];
            let maxNum = Number(DB.state.counters[col] || 0);
            arr.forEach(item => {
              if (item.recordCode) {
                const m = String(item.recordCode).match(/-(\d+)$/);
                if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
              }
            });
            arr.forEach(item => {
              if (!item.recordCode) {
                maxNum += 1;
                item.recordCode = `${meta.prefix}-${maxNum}`;
              }
            });
            DB.state.counters[col] = maxNum;
          });
        },

        log(actionType, collectionName, recordObj, summaryDesc, changes = []) {
          try {
            if (!Array.isArray(DB.state.auditLogs)) DB.state.auditLogs = [];
            const meta = RECORD_PREFIX_MAP[collectionName] || { prefix: 'REC', label: 'سایر رکوردها' };
            const docDate = recordObj?.date || recordObj?.issueDate || recordObj?.startDate || recordObj?.createdDate || recordObj?.openingDate || Jalali.todayStr();
            const bId = recordObj?.buildingId || (collectionName === 'buildings' ? recordObj?.id : DB.activeBuilding()?.id) || '';
            const bObj = DB.state.buildings.find(x => x.id === bId);

            const entry = {
              id: DB.uid('aud'),
              actionType,
              collection: collectionName,
              docTypeLabel: meta.label,
              recordCode: recordObj?.recordCode || recordObj?.voucherNo || recordObj?.id || '-',
              buildingId: bId,
              buildingName: bObj?.name || '',
              docDate: Jalali.normalize(docDate) || Jalali.todayStr(),
              createdDate: Jalali.normalize(recordObj?.createdAt || docDate) || Jalali.todayStr(),
              desc: summaryDesc || '-',
              changes: Array.isArray(changes) ? changes : [],
              snapshot: JSON.parse(JSON.stringify(recordObj || {})),
              modDate: Jalali.todayStr(),
              modTime: Jalali.nowTimeStr(),
              ts: Date.now()
            };
            DB.state.auditLogs.push(entry);
            return true;
          } catch (err) {
            UI.toast('خطا در ثبت سابقه در دفتر اصلاحات!', 'error');
            return false;
          }
        }
      };

      /* ======================================================================
         ۵. لایه ذخیره‌سازی محلی + کدینگ قطعی مطابق فایل CODING.docx (اصلاح ۴ و ۲۴)
         ====================================================================== */
      const STORAGE_KEY = 'MODIRA_V6_STATE';
      const BACKUP_STORE_KEY = 'MODIRA_BACKUP_FOLDER_V1';
      const DB_NAME = 'ModiraBuildingDB_v6';
      const DB_STORE = 'appState';

      const OFFICIAL_CODING_GROUPS = [
        { id: 'eg_100', recordCode: 'EG-1', code: '100', title: 'نیروی انسانی و خدمات پرسنلی', categoryType: 'current', active: true },
        { id: 'eg_110', recordCode: 'EG-2', code: '110', title: 'قبوض و مصرف انرژی مشاعات', categoryType: 'current', active: true },
        { id: 'eg_120', recordCode: 'EG-3', code: '120', title: 'آسانسور و تجهیزات وابسته', categoryType: 'current', active: true },
        { id: 'eg_130', recordCode: 'EG-4', code: '130', title: 'تأسیسات مکانیکی و موتورخانه', categoryType: 'current', active: true },
        { id: 'eg_140', recordCode: 'EG-5', code: '140', title: 'آبرسانی، فاضلاب و تخلیه', categoryType: 'current', active: true },
        { id: 'eg_150', recordCode: 'EG-6', code: '150', title: 'نظافت، پسماند و فضای سبز', categoryType: 'current', active: true },
        { id: 'eg_160', recordCode: 'EG-7', code: '160', title: 'حفاظت، برق و ایمنی ساختمان', categoryType: 'current', active: true },
        { id: 'eg_170', recordCode: 'EG-8', code: '170', title: 'تعمیرات و نگهداری عمومی ساختمان', categoryType: 'current', active: true },
        { id: 'eg_180', recordCode: 'EG-9', code: '180', title: 'مدیریت، امور اداری و ارتباطات', categoryType: 'current', active: true },
        { id: 'eg_190', recordCode: 'EG-10', code: '190', title: 'بیمه، عوارض و امور حقوقی', categoryType: 'current', active: true },
        { id: 'eg_200', recordCode: 'EG-11', code: '200', title: 'امکانات رفاهی و مشاعات', categoryType: 'current', active: true },
        { id: 'eg_210', recordCode: 'EG-12', code: '210', title: 'حمل‌ونقل و خدمات پشتیبانی', categoryType: 'current', active: true },
        { id: 'eg_220', recordCode: 'EG-13', code: '220', title: 'هزینه‌های اضطراری و متفرقه مصوب', categoryType: 'current', active: true },
        { id: 'eg_300', recordCode: 'EG-14', code: '300', title: 'تعمیرات اساسی و بازسازی', categoryType: 'non_current', active: true },
        { id: 'eg_310', recordCode: 'EG-15', code: '310', title: 'خرید دارایی و تجهیزات سرمایه‌ای', categoryType: 'non_current', active: true },
        { id: 'eg_330', recordCode: 'EG-16', code: '330', title: 'هزینه‌های مالی و بانکی', categoryType: 'financial', active: true }
      ];

      const OFFICIAL_CODING_HEADS = [
        // 100 نیروی انسانی
        { id: 'eh_100_001', recordCode: 'EH-1', groupId: 'eg_100', code: '100-001', title: 'حقوق و دستمزد سرایدار، نگهبان و نظافتچی', active: true },
        { id: 'eh_100_002', recordCode: 'EH-2', groupId: 'eg_100', code: '100-002', title: 'اضافه‌کاری، مزایا، عیدی و پاداش کارکنان', active: true },
        { id: 'eh_100_003', recordCode: 'EH-3', groupId: 'eg_100', code: '100-003', title: 'بیمه، سنوات و مزایای پایان خدمت کارکنان', active: true },
        // 110 آب، برق، گاز و انرژی
        { id: 'eh_110_001', recordCode: 'EH-4', groupId: 'eg_110', code: '110-001', title: 'قبوض آب و برق مشاعات', active: true },
        { id: 'eh_110_002', recordCode: 'EH-5', groupId: 'eg_110', code: '110-002', title: 'قبض گاز و سوخت مشاعات', active: true },
        { id: 'eh_110_003', recordCode: 'EH-6', groupId: 'eg_110', code: '110-003', title: 'آب تانکری و سایر انرژی‌ها', active: true },
        // 120 آسانسور
        { id: 'eh_120_001', recordCode: 'EH-7', groupId: 'eg_120', code: '120-001', title: 'سرویس دوره‌ای و نگهداری آسانسور', active: true },
        { id: 'eh_120_002', recordCode: 'EH-8', groupId: 'eg_120', code: '120-002', title: 'تعمیرات و قطعات تخصصی آسانسور', active: true },
        { id: 'eh_120_003', recordCode: 'EH-9', groupId: 'eg_120', code: '120-003', title: 'بازرسی فنی، بیمه و ایمنی آسانسور', active: true },
        // 130 تأسیسات و موتورخانه
        { id: 'eh_130_001', recordCode: 'EH-10', groupId: 'eg_130', code: '130-001', title: 'سرویس و نگهداری موتورخانه', active: true },
        { id: 'eh_130_002', recordCode: 'EH-11', groupId: 'eg_130', code: '130-002', title: 'تعمیرات پمپ، دیگ و مشعل موتورخانه', active: true },
        { id: 'eh_130_003', recordCode: 'EH-12', groupId: 'eg_130', code: '130-003', title: 'سیستم سرمایش و گرمایش', active: true },
        { id: 'eh_130_004', recordCode: 'EH-13', groupId: 'eg_130', code: '130-004', title: 'قطعات، رسوب‌زدایی و شست‌وشو', active: true },
        // 140 آب‌رسانی و فاضلاب
        { id: 'eh_140_001', recordCode: 'EH-14', groupId: 'eg_140', code: '140-001', title: 'سرویس و تعمیر پمپ، بوسترپمپ و مخازن آب', active: true },
        { id: 'eh_140_002', recordCode: 'EH-15', groupId: 'eg_140', code: '140-002', title: 'تعمیرات لوله‌کشی و رفع نشتی و گرفتگی', active: true },
        { id: 'eh_140_003', recordCode: 'EH-16', groupId: 'eg_140', code: '140-003', title: 'تخلیه چاه و شست‌وشوی مخازن', active: true },
        // 150 نظافت و فضای سبز
        { id: 'eh_150_001', recordCode: 'EH-17', groupId: 'eg_150', code: '150-001', title: 'مواد شوینده و اقلام مصرفی نظافت', active: true },
        { id: 'eh_150_002', recordCode: 'EH-18', groupId: 'eg_150', code: '150-002', title: 'خدمات نظافت و جمع‌آوری پسماند', active: true },
        { id: 'eh_150_003', recordCode: 'EH-19', groupId: 'eg_150', code: '150-003', title: 'باغبانی، گل و گیاه و آبیاری', active: true },
        { id: 'eh_150_004', recordCode: 'EH-20', groupId: 'eg_150', code: '150-004', title: 'سم‌پاشی و ضدعفونی', active: true },
        // 160 امنیت، برق و ایمنی
        { id: 'eh_160_001', recordCode: 'EH-21', groupId: 'eg_160', code: '160-001', title: 'نگهبانی و کنترل تردد', active: true },
        { id: 'eh_160_002', recordCode: 'EH-22', groupId: 'eg_160', code: '160-002', title: 'نگهداری دوربین، آیفون و تجهیزات حفاظتی', active: true },
        { id: 'eh_160_003', recordCode: 'EH-23', groupId: 'eg_160', code: '160-003', title: 'روشنایی و تعمیرات برق مشاعات', active: true },
        { id: 'eh_160_004', recordCode: 'EH-24', groupId: 'eg_160', code: '160-004', title: 'UPS و برق اضطراری و ژنراتور', active: true },
        { id: 'eh_160_005', recordCode: 'EH-25', groupId: 'eg_160', code: '160-005', title: 'آتش‌نشانی و تجهیزات ایمنی', active: true },
        // 170 تعمیرات عمومی ساختمان
        { id: 'eh_170_001', recordCode: 'EH-26', groupId: 'eg_170', code: '170-001', title: 'تعمیرات درب، پنجره و درب پارکینگ', active: true },
        { id: 'eh_170_002', recordCode: 'EH-27', groupId: 'eg_170', code: '170-002', title: 'تعمیرات موضعی نما، پشت‌بام و عایق‌کاری', active: true },
        { id: 'eh_170_003', recordCode: 'EH-28', groupId: 'eg_170', code: '170-003', title: 'تعمیرات کف، دیوار، کاشی و نقاشی', active: true },
        { id: 'eh_170_004', recordCode: 'EH-29', groupId: 'eg_170', code: '170-004', title: 'تعمیرات پارکینگ، محوطه و مشاعات', active: true },
        // 180 مدیریت و امور اداری
        { id: 'eh_180_001', recordCode: 'EH-30', groupId: 'eg_180', code: '180-001', title: 'حق‌الزحمه مدیریت و خدمات حسابداری', active: true },
        { id: 'eh_180_002', recordCode: 'EH-31', groupId: 'eg_180', code: '180-002', title: 'لوازم اداری، چاپ و جلسات', active: true },
        { id: 'eh_180_003', recordCode: 'EH-32', groupId: 'eg_180', code: '180-003', title: 'تلفن، اینترنت، پیامک و نرم‌افزار', active: true },
        { id: 'eh_180_004', recordCode: 'EH-33', groupId: 'eg_180', code: '180-004', title: 'رفت‌وآمد و خدمات اداری', active: true },
        // 190 بیمه، عوارض و امور حقوقی
        { id: 'eh_190_001', recordCode: 'EH-34', groupId: 'eg_190', code: '190-001', title: 'بیمه آتش‌سوزی و مسئولیت مدنی ساختمان', active: true },
        { id: 'eh_190_002', recordCode: 'EH-35', groupId: 'eg_190', code: '190-002', title: 'عوارض، مالیات و هزینه‌های مجوز', active: true },
        { id: 'eh_190_003', recordCode: 'EH-36', groupId: 'eg_190', code: '190-003', title: 'وکیل، دادرسی و کارشناسی', active: true },
        // 200 امکانات رفاهی و مشاعات
        { id: 'eh_200_001', recordCode: 'EH-37', groupId: 'eg_200', code: '200-001', title: 'استخر، جکوزی، سونا و سالن ورزشی', active: true },
        { id: 'eh_200_002', recordCode: 'EH-38', groupId: 'eg_200', code: '200-002', title: 'سالن اجتماعات و فضای رفاهی', active: true },
        { id: 'eh_200_003', recordCode: 'EH-39', groupId: 'eg_200', code: '200-003', title: 'مبلمان، تزئینات و تجهیزات مشاعات', active: true },
        // 210 حمل‌ونقل و خدمات پیمانکاری
        { id: 'eh_210_001', recordCode: 'EH-40', groupId: 'eg_210', code: '210-001', title: 'حمل مصالح، تجهیزات و نخاله', active: true },
        { id: 'eh_210_002', recordCode: 'EH-41', groupId: 'eg_210', code: '210-002', title: 'خدمات فنی و پیمانکاری', active: true },
        { id: 'eh_210_003', recordCode: 'EH-42', groupId: 'eg_210', code: '210-003', title: 'اجاره ابزار و ماشین‌آلات', active: true },
        // 220 هزینه‌های اضطراری و متفرقه
        { id: 'eh_220_001', recordCode: 'EH-43', groupId: 'eg_220', code: '220-001', title: 'تعمیرات فوری و خسارات', active: true },
        { id: 'eh_220_002', recordCode: 'EH-44', groupId: 'eg_220', code: '220-002', title: 'حوادث، آب‌گرفتگی و خدمات امدادی', active: true },
        { id: 'eh_220_003', recordCode: 'EH-45', groupId: 'eg_220', code: '220-003', title: 'سایر هزینه‌های تأییدشده', active: true },
        // 300 تعمیرات اساسی و بازسازی (غیرجاری)
        { id: 'eh_300_001', recordCode: 'EH-46', groupId: 'eg_300', code: '300-001', title: 'بازسازی اساسی ساختمان، نما و پشت‌بام', active: true },
        { id: 'eh_300_002', recordCode: 'EH-47', groupId: 'eg_300', code: '300-002', title: 'بازسازی آسانسور و تأسیسات', active: true },
        { id: 'eh_300_003', recordCode: 'EH-48', groupId: 'eg_300', code: '300-003', title: 'پروژه‌های عمرانی مشاعات', active: true },
        // 310 خرید دارایی و تجهیزات سرمایه‌ای (غیرجاری)
        { id: 'eh_310_001', recordCode: 'EH-49', groupId: 'eg_310', code: '310-001', title: 'خرید و نصب تجهیزات سرمایه‌ای موتورخانه و پمپ', active: true },
        { id: 'eh_310_002', recordCode: 'EH-50', groupId: 'eg_310', code: '310-002', title: 'خرید تجهیزات آسانسور و امنیتی', active: true },
        { id: 'eh_310_003', recordCode: 'EH-51', groupId: 'eg_310', code: '310-003', title: 'خرید تجهیزات سرمایش، گرمایش و رفاهی', active: true },
        { id: 'eh_310_004', recordCode: 'EH-52', groupId: 'eg_310', code: '310-004', title: 'سایر خریدهای سرمایه‌ای ساختمان', active: true },
        // 330 هزینه‌های مالی و بانکی
        { id: 'eh_330_001', recordCode: 'EH-53', groupId: 'eg_330', code: '330-001', title: 'کارمزد انتقال وجه و خدمات بانکی', active: true },
        { id: 'eh_330_002', recordCode: 'EH-54', groupId: 'eg_330', code: '330-002', title: 'کارمزد کارت‌خوان، درگاه و تسهیلات', active: true }
      ];

      // روش تسهیم پیشنهادی هر سرفصل؛ مدیر هنگام ثبت هر هزینه می‌تواند آن را تغییر دهد.
      const HEAD_ALLOCATION_DEFAULTS = {
        '110-001': 'equal', '110-002': 'area', '110-003': 'residents',
        '100-001': 'equal', '100-002': 'equal', '100-003': 'equal',
        '120-001': 'equal', '120-002': 'equal', '120-003': 'equal',
        '130-001': 'area', '130-002': 'area', '130-003': 'area', '130-004': 'area',
        '140-001': 'residents', '140-002': 'residents', '140-003': 'equal',
        '150-001': 'equal', '150-002': 'equal', '150-003': 'equal', '150-004': 'equal',
        '160-001': 'equal', '160-002': 'equal', '160-003': 'equal', '160-004': 'equal', '160-005': 'equal',
        '170-001': 'equal', '170-002': 'area', '170-003': 'area', '170-004': 'equal',
        '180-001': 'equal', '180-002': 'equal', '180-003': 'equal', '180-004': 'equal',
        '190-001': 'area', '190-002': 'area', '190-003': 'equal',
        '200-001': 'equal', '200-002': 'equal', '200-003': 'equal',
        '210-001': 'area', '210-002': 'equal', '210-003': 'equal',
        '220-001': 'equal', '220-002': 'equal', '220-003': 'equal',
        '300-001': 'area', '300-002': 'equal', '300-003': 'area',
        '310-001': 'area', '310-002': 'equal', '310-003': 'area', '310-004': 'area',
        '330-001': 'equal', '330-002': 'equal'
      };
      const OWNER_RESPONSIBILITY_HEADS = new Set([
        '120-002','120-003','130-002','130-004','140-001','140-002',
        '160-002','160-003','160-004','160-005','170-002','170-003',
        '190-001','190-002','190-003','220-001','220-002',
        '300-001','300-002','300-003','310-001','310-002','310-003','310-004'
      ]);
      const HEAD_RESPONSIBLE_DEFAULTS = Object.fromEntries(OFFICIAL_CODING_HEADS.map(h => [
        h.code, (OWNER_RESPONSIBILITY_HEADS.has(h.code) || OFFICIAL_CODING_GROUPS.find(g=>g.id===h.groupId)?.categoryType==='non_current') ? 'owner' : 'resident'
      ]));
      OFFICIAL_CODING_HEADS.forEach(h => {
        h.defaultAllocationMethod = HEAD_ALLOCATION_DEFAULTS[h.code] || 'equal';
        h.defaultResponsibleType = HEAD_RESPONSIBLE_DEFAULTS[h.code] || 'resident';
      });

      const defaultState = () => ({
        version: 8,
        sampleDataVersion: '',
        setupCompleted: false,
        codingVersion: 'CODING_DOCX_V1',
        counters: {},
        auditLogs: [],
        autoChargeIssueLogs: [],
        settings: {
          managerName: 'مدیر ساختمان',
          managerPhone: '',
          currency: 'ریال',
          digitMode: 'fa',
          theme: 'light',
          activeBuildingId: ''
        },
        buildings: [],
        units: [],
        persons: [],
        contractors: [],
        accounts: [],
        expenseGroups: JSON.parse(JSON.stringify(OFFICIAL_CODING_GROUPS)),
        expenseHeads: JSON.parse(JSON.stringify(OFFICIAL_CODING_HEADS)),
        charges: [],
        discounts: [],
        autoChargePatterns: [],
        receipts: [],
        payments: [],
        expenses: [],
        transfers: [],
        personTransfers: [],
        tasks: [],
        repairs: [],
        notices: [],
        documents: [],
        buildingRules: [],
        forecastAssumptions: {},
        officialApartmentLaw: null
      });

      const DB = {
        state: defaultState(),
        idb: null,
        dirty: false,

        uid(prefix = 'id') {
          return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        },

        openIDB() {
          return new Promise((resolve) => {
            if (!('indexedDB' in window)) return resolve(null);
            try {
              const req = indexedDB.open(DB_NAME, 1);
              req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(DB_STORE)) {
                  db.createObjectStore(DB_STORE);
                }
              };
              req.onsuccess = (e) => {
                this.idb = e.target.result;
                resolve(this.idb);
              };
              req.onerror = () => resolve(null);
            } catch (_) {
              resolve(null);
            }
          });
        },

        migrateCodingSafely() {
          // مهاجرت ایمن کدینگ گروه‌ها و سرفصل‌ها مطابق CODING.docx بدون حذف سابقه مالی اسناد قبلی (اصلاح ۴ و ۲۴)
          if (this.state.codingVersion === 'CODING_DOCX_V1') return;

          const legacyToNewMap = {
            eg_100: { grp: 'eg_180', head: 'eh_180_002' },
            eg_200: { grp: 'eg_150', head: 'eh_150_002' },
            eg_300: { grp: 'eg_210', head: 'eh_210_002' },
            eg_400: { grp: 'eg_130', head: 'eh_130_001' },
            eg_500: { grp: 'eg_170', head: 'eh_170_004' },
            eg_600: { grp: 'eg_120', head: 'eh_120_001' },
            eg_700: { grp: 'eg_110', head: 'eh_110_001' },
            eg_800: { grp: 'eg_160', head: 'eh_160_005' },
            eg_900: { grp: 'eg_150', head: 'eh_150_003' },
            eg_1000: { grp: 'eg_190', head: 'eh_190_001' },
            eg_1100: { grp: 'eg_220', head: 'eh_220_003' },
            eh_201: { grp: 'eg_150', head: 'eh_150_002' },
            eh_401: { grp: 'eg_130', head: 'eh_130_002' },
            eh_601: { grp: 'eg_120', head: 'eh_120_001' },
            eh_701: { grp: 'eg_110', head: 'eh_110_001' },
            eh_801: { grp: 'eg_160', head: 'eh_160_005' }
          };

          const usedGroupIds = new Set((this.state.expenses || []).map(e => e.groupId).filter(Boolean));
          const usedHeadIds = new Set((this.state.expenses || []).map(e => e.headId).filter(Boolean));

          // نگاشت ایمن اسناد هزینه قدیمی به کدینگ جدید
          (this.state.expenses || []).forEach(exp => {
            if (exp.headId && legacyToNewMap[exp.headId]) {
              exp.groupId = legacyToNewMap[exp.headId].grp;
              exp.headId = legacyToNewMap[exp.headId].head;
            } else if (exp.groupId && legacyToNewMap[exp.groupId]) {
              const target = legacyToNewMap[exp.groupId];
              exp.groupId = target.grp;
              if (!exp.headId || legacyToNewMap[exp.headId]) {
                exp.headId = target.head;
              }
            }
          });

          const newGroups = JSON.parse(JSON.stringify(OFFICIAL_CODING_GROUPS));
          const newHeads = JSON.parse(JSON.stringify(OFFICIAL_CODING_HEADS));
          const newGrpIds = new Set(newGroups.map(g => g.id));
          const newHeadIds = new Set(newHeads.map(h => h.id));

          // نگهداری تاریخی رکوردهای سفارشی/قدیمی که هنوز در اسناد ارجاع دارند
          (this.state.expenseGroups || []).forEach(oldG => {
            if (!newGrpIds.has(oldG.id) && usedGroupIds.has(oldG.id)) {
              newGroups.push({ ...oldG, active: false });
            }
          });
          (this.state.expenseHeads || []).forEach(oldH => {
            if (!newHeadIds.has(oldH.id) && usedHeadIds.has(oldH.id)) {
              newHeads.push({ ...oldH, active: false });
            }
          });

          this.state.expenseGroups = newGroups;
          this.state.expenseHeads = newHeads;
          this.state.codingVersion = 'CODING_DOCX_V1';
        },

        async load() {
          await this.openIDB();
          let loaded = null;
          try {
            const lsRaw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('MODIRA_V5_STATE');
            if (lsRaw) loaded = JSON.parse(lsRaw);
          } catch (_) {}

          if (!loaded && this.idb) {
            try {
              loaded = await new Promise((resolve) => {
                const tx = this.idb.transaction(DB_STORE, 'readonly');
                const st = tx.objectStore(DB_STORE);
                const r = st.get('mainState');
                r.onsuccess = () => resolve(r.result || null);
                r.onerror = () => resolve(null);
              });
            } catch (_) {}
          }

          if (loaded && typeof loaded === 'object') {
            const base = defaultState();
            this.state = {
              ...base,
              ...loaded,
              settings: { ...base.settings, ...(loaded.settings || {}) }
            };
          }
          if (!Array.isArray(this.state.autoChargeIssueLogs)) {
            this.state.autoChargeIssueLogs = [];
          }
          this.migrateCodingSafely();
          const safeCodingTitleRenames = {
            groups: {
              'eg_100':['نیروی انسانی','نیروی انسانی و خدمات پرسنلی'], 'eg_110':['آب، برق، گاز و انرژی','قبوض و مصرف انرژی مشاعات'],
              'eg_120':['آسانسور','آسانسور و تجهیزات وابسته'], 'eg_130':['تأسیسات و موتورخانه','تأسیسات مکانیکی و موتورخانه'],
              'eg_140':['آب‌رسانی و فاضلاب','آبرسانی، فاضلاب و تخلیه'], 'eg_150':['نظافت و فضای سبز','نظافت، پسماند و فضای سبز'],
              'eg_160':['امنیت، برق و ایمنی','حفاظت، برق و ایمنی ساختمان'], 'eg_170':['تعمیرات عمومی ساختمان','تعمیرات و نگهداری عمومی ساختمان'],
              'eg_180':['مدیریت و امور اداری','مدیریت، امور اداری و ارتباطات'], 'eg_210':['حمل‌ونقل و خدمات پیمانکاری','حمل‌ونقل و خدمات پشتیبانی'],
              'eg_220':['هزینه‌های اضطراری و متفرقه','هزینه‌های اضطراری و متفرقه مصوب']
            },
            heads: {
              'eh_100_001':['حقوق سرایدار، نگهبان و نظافتچی','حقوق و دستمزد سرایدار، نگهبان و نظافتچی'],
              'eh_100_003':['بیمه، سنوات و ملزومات کارکنان','بیمه، سنوات و مزایای پایان خدمت کارکنان'],
              'eh_110_001':['آب و برق مشاعات','قبوض آب و برق مشاعات'], 'eh_110_002':['گاز و سوخت ساختمان','قبض گاز و سوخت مشاعات'],
              'eh_120_001':['سرویس و نگهداری آسانسور','سرویس دوره‌ای و نگهداری آسانسور'],
              'eh_120_002':['تعمیرات و قطعات آسانسور','تعمیرات و قطعات تخصصی آسانسور'],
              'eh_120_003':['بازرسی، بیمه و ایمنی آسانسور','بازرسی فنی، بیمه و ایمنی آسانسور'],
              'eh_130_002':['تعمیر پمپ، دیگ، مشعل و تجهیزات','تعمیرات پمپ، دیگ و مشعل موتورخانه'],
              'eh_140_001':['پمپ، بوسترپمپ و مخازن آب','سرویس و تعمیر پمپ، بوسترپمپ و مخازن آب'],
              'eh_140_002':['لوله‌کشی، نشتی و گرفتگی','تعمیرات لوله‌کشی و رفع نشتی و گرفتگی'],
              'eh_150_001':['مواد شوینده و لوازم نظافت','مواد شوینده و اقلام مصرفی نظافت'],
              'eh_150_002':['خدمات نظافت و جمع‌آوری زباله','خدمات نظافت و جمع‌آوری پسماند'],
              'eh_160_002':['دوربین، آیفون و تجهیزات حفاظتی','نگهداری دوربین، آیفون و تجهیزات حفاظتی'],
              'eh_160_003':['روشنایی، سیم‌کشی و تابلو برق','روشنایی و تعمیرات برق مشاعات'],
              'eh_170_002':['تعمیرات نما، پشت‌بام و عایق‌کاری','تعمیرات موضعی نما، پشت‌بام و عایق‌کاری'],
              'eh_180_001':['حق‌الزحمه مدیریت و حسابداری','حق‌الزحمه مدیریت و خدمات حسابداری'],
              'eh_190_001':['بیمه ساختمان و مسئولیت','بیمه آتش‌سوزی و مسئولیت مدنی ساختمان'],
              'eh_190_002':['عوارض، مالیات و مجوزها','عوارض، مالیات و هزینه‌های مجوز'],
              'eh_300_001':['بازسازی ساختمان، نما و پشت‌بام','بازسازی اساسی ساختمان، نما و پشت‌بام'],
              'eh_310_001':['خرید تجهیزات موتورخانه و پمپ','خرید و نصب تجهیزات سرمایه‌ای موتورخانه و پمپ']
            }
          };
          let codingMetaChanged = false;
          (this.state.expenseGroups||[]).forEach(g=>{const r=safeCodingTitleRenames.groups[g.id];if(r&&g.title===r[0]){g.title=r[1];codingMetaChanged=true;}});
          (this.state.expenseHeads||[]).forEach(h=>{const r=safeCodingTitleRenames.heads[h.id];if(r&&h.title===r[0]){h.title=r[1];codingMetaChanged=true;}});
          (this.state.expenseHeads || []).forEach(h => {
            if (!h.defaultAllocationMethod) { h.defaultAllocationMethod = HEAD_ALLOCATION_DEFAULTS[h.code] || 'equal'; codingMetaChanged=true; }
            if (!h.defaultResponsibleType) { h.defaultResponsibleType = HEAD_RESPONSIBLE_DEFAULTS[h.code] || (OFFICIAL_CODING_GROUPS.find(g=>g.id===h.groupId)?.categoryType==='non_current' ? 'owner' : 'resident'); codingMetaChanged=true; }
          });
          AuditEngine.ensureAllRecordCodes();
          if (codingMetaChanged) await this.save();
        },

        async save() {
          AuditEngine.ensureAllRecordCodes();
          const jsonStr = JSON.stringify(this.state);
          try {
            localStorage.setItem(STORAGE_KEY, jsonStr);
            this.dirty = false;
          } catch (err) {
            UI.toast('خطا در ذخیره‌سازی LocalStorage (احتمال پر بودن فضا).', 'error');
            return false;
          }
          if (this.idb) {
            try {
              const tx = this.idb.transaction(DB_STORE, 'readwrite');
              tx.objectStore(DB_STORE).put(this.state, 'mainState');
            } catch (_) {}
          }
          return true;
        },

        activeBuilding() {
          const id = this.state.settings.activeBuildingId;
          if (!id) return this.state.buildings[0] || null;
          return this.state.buildings.find(b => b.id === id) || this.state.buildings[0] || null;
        },

        forBuilding(collectionName, buildingId = null) {
          const bId = buildingId || this.activeBuilding()?.id;
          if (!bId) return [];
          return (this.state[collectionName] || []).filter(item => item.buildingId === bId);
        }
      };

      /* ======================================================================
         ۶. موتور حسابداری و محاسبات مالی مستقل هر ساختمان
         ====================================================================== */
      const FinanceEngine = {
        isNonCurrentCharge(c) {
          const raw = `${c?.chargeType || ''} ${c?.title || ''}`.toLowerCase();
          return /غیر.?جاری|سرمایه.?ای|non.?current|capital/.test(raw) || c?.categoryType === 'non_current' || c?.chargeNature === 'non_current';
        },
        getUnitLedger(unitId) {
          const u = DB.state.units.find(x => x.id === unitId);
          if (!u) return { rows: [], balance: 0, grossCharge: 0, netCharge: 0, totalPaid: 0 };

          const rows = [];
          if (u.openingAmount && Number(u.openingAmount) > 0) {
            const amt = Number(u.openingAmount);
            const isDeb = u.openingType === 'debtor';
            rows.push({
              isOpening: true,
              date: '',
              type: 'مانده نقل از قبل',
              docCode: '-',
              desc: isDeb ? 'مانده نقل از قبل (بدهکار)' : 'مانده نقل از قبل (بستانکار)',
              debit: isDeb ? amt : 0,
              credit: isDeb ? 0 : amt,
              balance: 0,
              seq: 0
            });
          }

          let grossCharge = 0;
          let totalDiscount = 0;
          let totalPaid = 0;

          DB.state.charges.filter(c => c.unitId === unitId && !this.isNonCurrentCharge(c)).forEach((c, idx) => {
            const amt = Number(c.amount || 0);
            grossCharge += amt;
            rows.push({
              isOpening: false,
              date: c.issueDate,
              type: 'صدور شارژ',
              docCode: c.recordCode || '-',
              desc: c.title || 'قبض شارژ',
              debit: amt,
              credit: 0,
              balance: 0,
              seq: idx + 1
            });
          });

          DB.state.discounts.filter(d => d.unitId === unitId).forEach((d, idx) => {
            const amt = Number(d.discountAmount || 0);
            totalDiscount += amt;
            rows.push({
              isOpening: false,
              date: d.date,
              type: 'تخفیف / تعدیل',
              docCode: d.recordCode || '-',
              desc: d.reason || 'تخفیف شارژ واحد',
              debit: 0,
              credit: amt,
              balance: 0,
              seq: idx + 1
            });
          });

          DB.state.receipts.filter(r => r.unitId === unitId && r.receiptPurpose !== 'reserve').forEach((r, idx) => {
            const allocations=Array.isArray(r.chargeAllocations)?r.chargeAllocations:[];
            let amt=0;
            if(allocations.length){
              amt=allocations.reduce((sum,a)=>{const ch=DB.state.charges.find(c=>c.id===a.chargeId);return sum+(ch&&!this.isNonCurrentCharge(ch)?Number(a.amount||0):0);},0);
            } else amt=Number(r.amount||0); // اسناد قدیمی فاقد تخصیص جزئی در کارتکس جاری حفظ می‌شوند.
            if(amt<=0)return;
            totalPaid += amt;
            const payerPerson = r.payerPersonId ? DB.state.persons.find(p=>p.id===r.payerPersonId) : null;
            const payerRoleText = r.payerPartyType === 'tenant' ? 'مستأجر' : (r.payerPartyType === 'owner' ? 'مالک' : 'پرداخت‌کننده واحد');
            rows.push({isOpening:false,date:r.date,type:'دریافت وجه',docCode:r.recordCode||r.voucherNo||'-',
              desc:`${r.desc || 'پرداخت شارژ'} — ${payerRoleText}${payerPerson?.fullName ? `: ${payerPerson.fullName}` : ''}`,
              debit:0,credit:amt,balance:0,seq:idx+1});
          });

          DB.state.payments.filter(p => p.payeeType === 'unit' && p.unitId === unitId && p.payeePartyType !== 'owner_noncurrent').forEach((p, idx) => {
            const amt = Number(p.amount || 0);
            rows.push({
              isOpening: false,
              date: p.date,
              type: 'استرداد / پرداخت به واحد',
              docCode: p.recordCode || p.voucherNo || '-',
              desc: p.desc || 'پرداخت به واحد',
              debit: amt,
              credit: 0,
              balance: 0,
              seq: idx + 1
            });
          });

          // انتقالات به‌صورت مستقل در کارتکس مبدأ و مقصد ثبت می‌شوند.
          (DB.state.personTransfers || []).filter(t => t.buildingId === u.buildingId).forEach((t, idx) => {
            const fromCharge=t.fromUnitId===unitId && (!t.fromLedgerId || t.fromLedgerId==='charge');
            const toCharge=t.toUnitId===unitId && (!t.toLedgerId || t.toLedgerId==='charge');
            const debt=t.transferKind!=='claim';
            const otherUnitId=t.fromUnitId===unitId?t.toUnitId:t.fromUnitId;
            const otherUnit=DB.state.units.find(x=>x.id===otherUnitId);
            const makeRow=(isFrom,offset)=>{
              const otherRole=(isFrom?t.toPartyType:t.fromPartyType)==='tenant'?'مستأجر':'مالک';
              const otherName=isFrom?t.toPersonName:t.fromPersonName;
              const debit=(isFrom?!debt:debt);
              rows.push({isOpening:false,date:t.date,type:debt?'انتقال بدهی':'انتقال طلب',docCode:t.recordCode||'-',
                desc:`${isFrom?'انتقال از':'انتقال به'} ${otherRole} ${otherName||''}، واحد ${otherUnit?.unitNumber||'-'} — ${t.desc||''}`,
                debit:debit?Number(t.amount||0):0,credit:debit?0:Number(t.amount||0),balance:0,seq:5000+idx*2+offset});
            };
            if(fromCharge)makeRow(true,0);
            if(toCharge)makeRow(false,1);
          });

          rows.sort((a, b) => {
            if (a.isOpening && !b.isOpening) return -1;
            if (!a.isOpening && b.isOpening) return 1;
            const cmp = Jalali.compare(a.date, b.date);
            return cmp !== 0 ? cmp : (a.seq - b.seq);
          });
          let bal = 0;
          rows.forEach(r => {
            bal += (r.debit - r.credit);
            r.balance = bal;
          });

          const netCharge = Math.max(0, grossCharge - totalDiscount);
          return { rows, balance: bal, grossCharge, netCharge, totalPaid };
        },

        getChargeOutstanding(chargeId, excludeReceiptId = null) {
          const target=DB.state.charges.find(c=>c.id===chargeId);
          if(!target)return 0;
          const charges=DB.state.charges.filter(c=>c.unitId===target.unitId).slice().sort((a,b)=>Jalali.compare(a.issueDate,b.issueDate));
          const remaining=new Map();
          charges.forEach(c=>{
            const discount=DB.state.discounts.filter(d=>d.chargeId===c.id).reduce((sum,d)=>sum+Number(d.discountAmount||0),0);
            const explicit=DB.state.receipts.filter(r=>r.id!==excludeReceiptId).reduce((sum,r)=>sum+(r.chargeAllocations||[]).filter(a=>a.chargeId===c.id).reduce((x,a)=>x+Number(a.amount||0),0),0);
            remaining.set(c.id,Math.max(0,Number(c.amount||0)-discount-explicit));
          });
          // رسیدهای قدیمی که هنوز تخصیص ریز به قبض ندارند، به ترتیب تاریخ به قدیمی‌ترین شارژهای سررسیدشده اعمال می‌شوند.
          const legacyReceipts=DB.state.receipts.filter(r=>r.id!==excludeReceiptId&&r.unitId===target.unitId&&r.receiptPurpose!=='reserve'&&(!Array.isArray(r.chargeAllocations)||r.chargeAllocations.length===0)).slice().sort((a,b)=>Jalali.compare(a.date,b.date));
          legacyReceipts.forEach(r=>{
            let left=Number(r.amount||0);
            for(const c of charges){
              if(left<=0)break;
              if(r.date&&c.issueDate&&Jalali.compare(c.issueDate,r.date)>0)continue;
              const due=Number(remaining.get(c.id)||0);
              if(due<=0)continue;
              const applied=Math.min(left,due);
              remaining.set(c.id,due-applied);
              left-=applied;
            }
          });
          return Math.max(0,Number(remaining.get(chargeId)||0));
        },

        getCurrentCostLedger(unitId) {
          const unit = DB.state.units.find(x => x.id === unitId);
          if (!unit) return { rows: [], balance: 0 };
          const rows = [];
          DB.state.charges.filter(c => c.unitId === unitId && !this.isNonCurrentCharge(c)).forEach((c, i) => rows.push({
            date: c.issueDate, type: 'اعتبار شارژ جاری صادرشده', docCode: c.recordCode || '-',
            desc: c.title || 'شارژ ماهانه (اعتبار تخصیص‌یافته)', debit: 0, credit: Number(c.amount || 0), seq: i + 1
          }));
          DB.state.expenses.filter(e => e.buildingId === unit.buildingId && e.categoryType !== 'non_current' && DB.state.expenseGroups.find(g => g.id === e.groupId)?.categoryType !== 'non_current' && Array.isArray(e.allocations)).forEach((e, i) => {
            const a = e.allocations.find(x => x.unitId === unitId);
            if (!a || !(Number(a.amount) > 0)) return;
            rows.push({ date: e.date, type: 'سهم هزینه جاری', docCode: e.recordCode || '-',
              desc: `${e.title} — مسئول: ${a.responsibleType === 'tenant' ? 'مستأجر' : a.responsibleType === 'owner' ? 'مالک' : 'واحد'}`,
              debit: Number(a.amount), credit: 0, seq: 1000 + i });
          });
          (DB.state.personTransfers||[]).filter(t=>t.buildingId===unit.buildingId && (
            (t.fromUnitId===unitId && (t.fromLedgerId||'charge')==='current') ||
            (t.toUnitId===unitId && (t.toLedgerId||'charge')==='current')
          )).forEach((t,i)=>{
            const isFrom=t.fromUnitId===unitId && (t.fromLedgerId||'charge')==='current';
            const isTo=t.toUnitId===unitId && (t.toLedgerId||'charge')==='current';
            const debt=t.transferKind!=='claim';
            const push=(from,offset)=>rows.push({date:t.date,type:debt?'انتقال بدهی بین کارتکس‌ها':'انتقال طلب بین کارتکس‌ها',docCode:t.recordCode||'-',
              desc:`${from?'انتقال از':'انتقال به'} کارتکس ${from?(t.fromLedgerId||'charge'):(t.toLedgerId||'charge')} — ${t.desc||''}`,
              debit:(from?!debt:debt)?Number(t.amount||0):0,credit:(from?debt:!debt)?Number(t.amount||0):0,seq:5000+i*2+offset});
            if(isFrom)push(true,0); if(isTo)push(false,1);
          });
          rows.sort((a,b) => Jalali.compare(a.date,b.date) || a.seq-b.seq);
          let bal = 0; rows.forEach(r => { bal += r.credit-r.debit; r.balance = bal; });
          return { rows, balance: bal };
        },

        getCapitalLedger(unitId) {
          const unit = DB.state.units.find(x => x.id === unitId);
          if (!unit) return { rows: [], balance: 0 };
          const rows = [];
          DB.state.charges.filter(c=>c.unitId===unitId && this.isNonCurrentCharge(c)).forEach((c,i)=>rows.push({date:c.issueDate,type:'صدور شارژ غیرجاری / سرمایه‌ای',docCode:c.recordCode||'-',desc:c.title||'شارژ غیرجاری واحد',debit:Number(c.amount||0),credit:0,seq:i+1}));
          DB.state.receipts.filter(r=>r.buildingId===unit.buildingId&&r.unitId===unitId&&r.receiptPurpose!=='reserve').forEach((r,i)=>{
            const allocations=Array.isArray(r.chargeAllocations)?r.chargeAllocations:[];
            const amt=allocations.reduce((sum,a)=>{const ch=DB.state.charges.find(c=>c.id===a.chargeId);return sum+(ch&&this.isNonCurrentCharge(ch)?Number(a.amount||0):0);},0);
            if(amt>0)rows.push({date:r.date,type:'دریافت بابت شارژ غیرجاری',docCode:r.recordCode||r.voucherNo||'-',desc:r.desc||'تسویه شارژ غیرجاری',debit:0,credit:amt,seq:1000+i});
          });
          DB.state.payments.filter(p => p.payeeType === 'unit' && p.unitId === unitId && p.payeePartyType === 'owner_noncurrent').forEach((p,i)=>rows.push({date:p.date,type:'پرداخت به مالک بابت امور غیرجاری',docCode:p.recordCode||p.voucherNo||'-',desc:p.desc||'پرداخت به مالک',debit:Number(p.amount||0),credit:0,seq:1500+i}));
          DB.state.receipts.filter(r => r.buildingId === unit.buildingId && r.unitId === unitId && r.receiptPurpose === 'reserve').forEach((r, i) => {
            rows.push({ date: r.date, type: 'واریز به صندوق ذخیره', docCode: r.recordCode || r.voucherNo || '-',
              desc: r.desc || 'واریزی سرمایه‌ای واحد', debit: 0, credit: Number(r.amount || 0), seq: 2000 + i });
          });
          (DB.state.personTransfers||[]).filter(t=>t.buildingId===unit.buildingId && (
            (t.fromUnitId===unitId && (t.fromLedgerId||'charge')==='capital') ||
            (t.toUnitId===unitId && (t.toLedgerId||'charge')==='capital')
          )).forEach((t,i)=>{
            const isFrom=t.fromUnitId===unitId && (t.fromLedgerId||'charge')==='capital';
            const isTo=t.toUnitId===unitId && (t.toLedgerId||'charge')==='capital';
            const debt=t.transferKind!=='claim';
            const push=(from,offset)=>rows.push({date:t.date,type:debt?'انتقال بدهی بین کارتکس‌ها':'انتقال طلب بین کارتکس‌ها',docCode:t.recordCode||'-',
              desc:`${from?'انتقال از':'انتقال به'} کارتکس ${from?(t.fromLedgerId||'charge'):(t.toLedgerId||'charge')} — ${t.desc||''}`,
              debit:(from?!debt:debt)?Number(t.amount||0):0,credit:(from?debt:!debt)?Number(t.amount||0):0,seq:5000+i*2+offset});
            if(isFrom)push(true,0); if(isTo)push(false,1);
          });
          rows.sort((a,b) => Jalali.compare(a.date,b.date) || a.seq-b.seq);
          let bal = 0; rows.forEach(r => { bal += r.debit-r.credit; r.balance = bal; });
          return { rows, balance: bal };
        },

        getNonCurrentCostLedger(unitId) {
          const unit = DB.state.units.find(x => x.id === unitId);
          if (!unit) return { rows: [], balance: 0 };
          const rows = [];
          DB.state.charges.filter(c => c.unitId === unitId && this.isNonCurrentCharge(c)).forEach((c, i) => rows.push({
            date: c.issueDate, type: 'اعتبار شارژ غیرجاری صادرشده', docCode: c.recordCode || '-',
            desc: c.title || 'شارژ غیرجاری / سرمایه‌ای', debit: 0, credit: Number(c.amount || 0), seq: i + 1
          }));
          DB.state.expenses.filter(e => e.buildingId === unit.buildingId && (e.categoryType === 'non_current' || DB.state.expenseGroups.find(g => g.id === e.groupId)?.categoryType === 'non_current') && Array.isArray(e.allocations)).forEach((e, i) => {
            const a = e.allocations.find(x => x.unitId === unitId);
            if (!a || !(Number(a.amount) > 0)) return;
            rows.push({ date: e.date, type: 'سهم هزینه غیرجاری / سرمایه‌ای', docCode: e.recordCode || '-',
              desc: `${e.title} — مسئول: ${a.responsibleType === 'tenant' ? 'مستأجر' : 'مالک'}`,
              debit: Number(a.amount), credit: 0, seq: 1000 + i });
          });
          (DB.state.personTransfers||[]).filter(t=>t.buildingId===unit.buildingId && (
            (t.fromUnitId===unitId && (t.fromLedgerId||'charge')==='capitalCost') ||
            (t.toUnitId===unitId && (t.toLedgerId||'charge')==='capitalCost')
          )).forEach((t,i)=>{
            const isFrom=t.fromUnitId===unitId && (t.fromLedgerId||'charge')==='capitalCost';
            const isTo=t.toUnitId===unitId && (t.toLedgerId||'charge')==='capitalCost';
            const debt=t.transferKind!=='claim';
            const push=(from,offset)=>rows.push({date:t.date,type:debt?'انتقال بدهی بین کارتکس‌ها':'انتقال طلب بین کارتکس‌ها',docCode:t.recordCode||'-',
              desc:`${from?'انتقال از':'انتقال به'} کارتکس ${from?(t.fromLedgerId||'charge'):(t.toLedgerId||'charge')} — ${t.desc||''}`,
              debit:(from?!debt:debt)?Number(t.amount||0):0,credit:(from?debt:!debt)?Number(t.amount||0):0,seq:5000+i*2+offset});
            if(isFrom)push(true,0); if(isTo)push(false,1);
          });
          rows.sort((a,b) => Jalali.compare(a.date,b.date) || a.seq-b.seq);
          let bal = 0; rows.forEach(r => { bal += r.credit-r.debit; r.balance = bal; });
          return { rows, balance: bal };
        },

        getAccountLedger(accountId) {
          const acc = DB.state.accounts.find(a => a.id === accountId);
          if (!acc) return { rows: [], balance: 0, totalDeposit: 0, totalWithdraw: 0 };

          const rows = [];
          if (Number(acc.openingBalance || 0) !== 0) {
            rows.push({
              isOpening: true,
              date: '',
              type: 'مانده نقل از قبل',
              docCode: '-',
              desc: 'مانده نقل از قبل حساب / صندوق',
              deposit: Number(acc.openingBalance || 0),
              withdraw: 0,
              balance: 0,
              seq: 0
            });
          }

          DB.state.receipts.filter(r => r.accountId === accountId).forEach((r, i) => {
            rows.push({
              isOpening: false,
              date: r.date,
              type: 'دریافت وجه',
              docCode: r.recordCode || r.voucherNo || '-',
              desc: r.desc || 'واریز دریافتی',
              deposit: Number(r.amount || 0),
              withdraw: 0,
              balance: 0,
              seq: i + 1
            });
          });

          DB.state.payments.filter(p => p.accountId === accountId).forEach((p, i) => {
            rows.push({
              isOpening: false,
              date: p.date,
              type: 'پرداخت وجه',
              docCode: p.recordCode || p.voucherNo || '-',
              desc: p.desc || 'برداشت پرداختی',
              deposit: 0,
              withdraw: Number(p.amount || 0),
              balance: 0,
              seq: i + 1
            });
          });

          DB.state.transfers.filter(t => t.toAccountId === accountId).forEach((t, i) => {
            rows.push({
              isOpening: false,
              date: t.date,
              type: 'انتقال داخلی (ورود)',
              docCode: t.recordCode || '-',
              desc: t.desc || 'انتقال از حساب دیگر ساختمان',
              deposit: Number(t.amount || 0),
              withdraw: 0,
              balance: 0,
              seq: i + 1
            });
          });

          DB.state.transfers.filter(t => t.fromAccountId === accountId).forEach((t, i) => {
            rows.push({
              isOpening: false,
              date: t.date,
              type: 'انتقال داخلی (خروج)',
              docCode: t.recordCode || '-',
              desc: t.desc || 'انتقال به حساب دیگر ساختمان',
              deposit: 0,
              withdraw: Number(t.amount || 0),
              balance: 0,
              seq: i + 1
            });
          });

          rows.sort((a, b) => {
            if (a.isOpening && !b.isOpening) return -1;
            if (!a.isOpening && b.isOpening) return 1;
            const cmp = Jalali.compare(a.date, b.date);
            return cmp !== 0 ? cmp : (a.seq - b.seq);
          });
          let bal = 0;
          let totalDeposit = 0;
          let totalWithdraw = 0;
          rows.forEach(r => {
            totalDeposit += r.deposit;
            totalWithdraw += r.withdraw;
            bal += (r.deposit - r.withdraw);
            r.balance = bal;
          });

          return { rows, balance: bal, totalDeposit, totalWithdraw };
        },

        getContractorLedger(contractorId, buildingId) {
          const contractor = DB.state.contractors.find(c => c.id === contractorId);
          const rows = [];

          if (contractor && Number(contractor.openingAmount || 0) > 0 && contractor.openingType && contractor.openingType !== 'none') {
            const amt = Number(contractor.openingAmount);
            const isCred = contractor.openingType === 'creditor';
            rows.push({
              isOpening: true,
              date: '',
              type: 'مانده نقل از قبل',
              docCode: '-',
              desc: isCred ? 'مانده نقل از قبل (بستانکار)' : 'مانده نقل از قبل (بدهکار)',
              debit: isCred ? 0 : amt,
              credit: isCred ? amt : 0,
              balance: 0,
              seq: 0
            });
          }

          DB.state.expenses
            .filter(e => e.buildingId === buildingId && e.contractorId === contractorId)
            .forEach((e, i) => {
              rows.push({
                isOpening: false,
                date: e.date,
                type: 'ثبت فاکتور / هزینه',
                docCode: e.recordCode || '-',
                desc: e.title || 'فاکتور پیمانکار',
                debit: 0,
                credit: Number(e.amount || 0),
                balance: 0,
                seq: i + 1
              });
            });

          DB.state.payments
            .filter(p => p.buildingId === buildingId && p.payeeType === 'contractor' && p.contractorId === contractorId)
            .forEach((p, i) => {
              rows.push({
                isOpening: false,
                date: p.date,
                type: 'پرداخت به پیمانکار',
                docCode: p.recordCode || p.voucherNo || '-',
                desc: p.desc || 'پرداخت وجه',
                debit: Number(p.amount || 0),
                credit: 0,
                balance: 0,
                seq: i + 1
              });
            });

          DB.state.receipts
            .filter(r => r.buildingId === buildingId && r.payerType === 'contractor' && r.contractorId === contractorId)
            .forEach((r, i) => {
              rows.push({
                isOpening: false,
                date: r.date,
                type: 'دریافت وجه از پیمانکار',
                docCode: r.recordCode || r.voucherNo || '-',
                desc: r.desc || 'دریافت وجه از پیمانکار',
                debit: 0,
                credit: Number(r.amount || 0),
                balance: 0,
                seq: i + 1
              });
            });

          rows.sort((a, bRow) => {
            if (a.isOpening && !bRow.isOpening) return -1;
            if (!a.isOpening && bRow.isOpening) return 1;
            const cmp = Jalali.compare(a.date, bRow.date);
            return cmp !== 0 ? cmp : (a.seq - bRow.seq);
          });
          let bal = 0;
          rows.forEach(r => {
            bal += (r.credit - r.debit);
            r.balance = bal;
          });
          return { rows, balance: bal };
        },

        getBuildingSummary(buildingId) {
          const bUnits = DB.forBuilding('units', buildingId);
          const bPersons = DB.forBuilding('persons', buildingId);
          const bRepairs = DB.forBuilding('repairs', buildingId);
          const openRepairsCount = bRepairs.filter(r => !['انجام‌شده', 'انجام شده'].includes((r.status || '').replace(/‌/g, ' '))).length;

          const bCharges = DB.forBuilding('charges', buildingId);
          const bDiscounts = DB.forBuilding('discounts', buildingId);
          const bReceipts = DB.forBuilding('receipts', buildingId);
          const bPayments = DB.forBuilding('payments', buildingId);
          const bExpenses = DB.forBuilding('expenses', buildingId);
          const bAccounts = DB.forBuilding('accounts', buildingId);

          const grossCharged = bCharges.reduce((s, c) => s + Number(c.amount || 0), 0);
          const totalDiscounts = bDiscounts.reduce((s, d) => s + Number(d.discountAmount || 0), 0);
          const netCharged = Math.max(0, grossCharged - totalDiscounts);

          const totalReceipts = bReceipts.reduce((s, r) => s + Number(r.amount || 0), 0);
          const chargeReceipts = bReceipts.filter(r => !!r.unitId && r.receiptPurpose !== 'reserve' && (!r.receiptPurpose || r.receiptPurpose === 'group_charge'));
          const totalChargeReceipts = chargeReceipts.reduce((sum, r) => sum + Number(r.amount || 0), 0);
          const totalPaidExpenses = bPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
          const totalRecordedExpenses = bExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

          let totalAccountsBalance = 0;
          bAccounts.forEach(a => {
            totalAccountsBalance += this.getAccountLedger(a.id).balance;
          });

          const unitBalances = bUnits.map(u => ({
            unit: u,
            ledger: this.getUnitLedger(u.id)
          }));

          const debtors = unitBalances
            .filter(item => item.ledger.balance > 0)
            .sort((a, b) => b.ledger.balance - a.ledger.balance);

          const totalDebt = debtors.reduce((s, item) => s + item.ledger.balance, 0);

          const collectedForRate = Math.min(netCharged, totalChargeReceipts);
          const collectionRate = netCharged > 0 ? Math.min(100, (collectedForRate / netCharged) * 100) : 0;
          const uncollectedRate = netCharged > 0 ? Math.max(0, 100 - collectionRate) : 0;

          return {
            activeBuildingsCount: DB.state.buildings.filter(b => !b.archived).length,
            unitsCount: bUnits.length,
            residentsCount: bPersons.length,
            openRepairsCount,
            grossCharged,
            totalDiscounts,
            netCharged,
            totalReceipts,
            totalChargeReceipts,
            totalPaidExpenses,
            totalRecordedExpenses,
            totalAccountsBalance,
            totalDebt,
            top3Debtors: debtors.slice(0, 3),
            allDebtors: debtors,
            collectionRate,
            uncollectedRate
          };
        }
      };

      /* ======================================================================
         ۷. ساختار منوی اصلی + دفتر اصلاحات + خروج از نرم‌افزار
         ====================================================================== */
      const MENU_CONFIG = [
        {
          id: 'dashboard',
          label: 'داشبورد',
          icon: 'modira_assets/icons3d/01_dashboard.png',
          fallback: '🏠',
          page: 'dashboard',
          children: []
        },
        {
          id: 'definitions',
          label: 'تعاریف',
          icon: 'modira_assets/icons3d/02_buildings.png',
          fallback: '🏢',
          children: [
            { label: 'مدیریت ساختمان‌ها', page: 'def_buildings' , icon: 'modira_assets/icons3d/10_building_management.png'},
            { label: 'مدیریت واحدها', page: 'def_units' , icon: 'modira_assets/icons3d/11_unit_management.png'},
            { label: 'مالکین و مستأجرها', page: 'def_persons' , icon: 'modira_assets/icons3d/12_residents.png'},
            { label: 'مدیریت پیمانکاران و فروشندگان', page: 'def_contractors' , icon: 'modira_assets/icons3d/13_contractors_vendors.png'},
            { label: 'حساب‌های بانکی و صندوق', page: 'def_accounts' , icon: 'modira_assets/icons3d/14_bank_accounts.png'},
            { label: 'تعریف گروه‌ها و سرفصل‌های هزینه‌ای', page: 'def_expense_heads' , icon: 'modira_assets/icons3d/15_expense_groups.png'}
          ]
        },
        {
          id: 'charge',
          label: 'شارژ ساختمان',
          icon: 'modira_assets/icons3d/03_building_charge.png',
          fallback: '⚡',
          children: [
            { label: 'صدور دستی شارژ', page: 'chg_issue_manual', icon: 'modira_assets/icons3d/16_issue_charge.png'},
            { label: 'صدور خودکار شارژ', page: 'chg_issue_auto', icon: 'modira_assets/icons3d/17_auto_charge_calendar.png'},
            { label: 'تخفیفات شارژ', page: 'chg_discounts' , icon: 'modira_assets/icons3d/42_discount_adjustment.png'},
          ]
        },
        {
          id: 'finance_ops',
          label: 'دریافت و پرداخت',
          icon: 'modira_assets/icons3d/04_payments_wallet.png',
          fallback: '💳',
          children: [
            { label: 'ثبت دریافت', page: 'fin_receipts' , icon: 'modira_assets/icons3d/19_payment_received.png'},
            { label: 'ثبت پرداخت', page: 'fin_payments' , icon: 'modira_assets/icons3d/20_payment_made.png'},
            { label: 'انتقال بین حساب‌ها', page: 'fin_transfers' , icon: 'modira_assets/icons3d/21_account_transfer.png'},
            { label: 'انتقال بدهی و طلب بین اشخاص و واحدها', page: 'fin_person_transfers' , icon: 'modira_assets/icons3d/22_resident_transfer.png'}
          ]
        },
        {
          id: 'expenses_main',
          label: 'ثبت هزینه‌ها و فاکتورها',
          icon: 'modira_assets/icons3d/05_expenses_invoices.png',
          fallback: '▤',
          page: 'fin_expenses',
          children: []
        },
        {
          id: 'reports',
          label: 'گزارشات',
          icon: 'modira_assets/icons3d/06_reports.png',
          fallback: '📊',
          children: [
            { label: 'دفتر روزنامه', page: 'rep_journal' , icon: 'modira_assets/icons3d/24_daily_logbook.png'},
            { label: 'کارتکس مالی واحدها', page: 'rep_debtors' , icon: 'modira_assets/icons3d/25_unit_financial_report.png'},
            { label: 'کارتکس پیمانکاران و فروشندگان', page: 'rep_contractors' , icon: 'modira_assets/icons3d/26_contractor_report.png'},
            { label: 'حساب‌های بانکی و صندوق', page: 'rep_accounts' , icon: 'modira_assets/icons3d/27_bank_fund_report.png'},
            { label: 'گزارش هزینه‌ها', page: 'rep_expenses' , icon: 'modira_assets/icons3d/28_expense_report.png'},
            { label: 'گزارش تسهیم هزینه‌ها', page: 'rep_expense_allocation' , icon: 'modira_assets/icons3d/32_expense_distribution.png'},
            { label: 'گزارش درآمدها و دریافت‌ها', page: 'rep_receipts' , icon: 'modira_assets/icons3d/29_income_report.png'},
            { label: 'سوابق شارژ', page: 'chg_history' , icon: 'modira_assets/icons3d/18_charge_history.png'},
            { label: 'گزارش وصول شارژ', page: 'rep_charges' , icon: 'modira_assets/icons3d/30_charge_collection_report.png'},
            { label: 'دفتر اصلاحات', page: 'rep_audit' , icon: 'modira_assets/icons3d/31_office_documents.png'}
          ]
        },
        {
          id: 'assistant',
          label: 'دستیار هوشمند ساختمان',
          icon: 'modira_assets/icons3d/07_smart_assistant.png',
          fallback: '🤖',
          children: [
            { label: 'پیش‌بینی و پیشنهاد شارژ', page: 'ai_forecast' , icon: 'modira_assets/icons3d/33_revenue_trend.png'},
            { label: 'یادآوری و وظایف مدیریتی', page: 'ai_tasks' , icon: 'modira_assets/icons3d/34_notifications.png'},
            { label: 'درخواست‌های تعمیرات', page: 'ai_repairs' , icon: 'modira_assets/icons3d/35_maintenance_requests.png'},
            { label: 'ثبت اطلاعیه‌ها', page: 'ai_notices' , icon: 'modira_assets/icons3d/36_announcements.png'},
            { label: 'اسناد و مدارک و ضمائم ساختمان', page: 'ai_documents' , icon: 'modira_assets/icons3d/37_documents_attachments.png'},
            { label: 'قوانین تملک آپارتمان‌ها', page: 'ai_rules' , icon: 'modira_assets/icons3d/38_rules_regulations.png'}
          ]
        },
        {
          id: 'settings',
          label: 'تنظیمات و پشتیبان‌گیری',
          icon: 'modira_assets/icons3d/08_settings_support.png',
          fallback: '⚙️',
          children: [
            { label: 'تنظیمات عمومی و مالی', page: 'set_general' , icon: 'modira_assets/icons3d/39_general_settings.png'},
            { label: 'پشتیبان‌گیری و بازیابی اطلاعات', page: 'set_backup' , icon: 'modira_assets/icons3d/40_data_backup.png'},
            { label: 'مدیریت داده‌های نمونه', page: 'set_sample' , icon: 'modira_assets/icons3d/41_sample_database.png'}
          ]
        },
        {
          id: 'exit_app',
          label: 'خروج از نرم‌افزار',
          icon: 'modira_assets/icons3d/09_logout.png',
          fallback: '🚪',
          isExit: true,
          children: []
        }
      ];

      /* ======================================================================
         ۸. رابط کاربری (UI) و استاندارد یکپارچه چاپ چندصفحه‌ای مدیرا
         ====================================================================== */
      const UI = {
        currentPage: 'dashboard',
        pageHistory: ['dashboard'],
        openGroupId: null,
        floatingMenuSuppressedGroupId: null,
        modalStack: [],

        esc(str) {
          if (str === null || str === undefined) return '';
          return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
        },

        toast(msg, type = 'info') {
          const cont = document.getElementById('toastContainer');
          if (!cont) return;
          const item = document.createElement('div');
          item.className = `toast-item ${type}`;
          item.textContent = msg;
          cont.appendChild(item);
          setTimeout(() => item.remove(), 4200);
        },

        applyTheme() {
          const theme = DB.state.settings.theme || 'light';
          if (theme === 'system') {
            const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
          } else {
            document.documentElement.setAttribute('data-theme', theme);
          }
        },

        updateHeaderInfo() {
          const b = DB.activeBuilding();
          const sel = document.getElementById('topbarBuildingSelect');
          if (sel) {
            const activeBuildings = DB.state.buildings.filter(item => !item.archived && item.active !== false);
            const listToShow = activeBuildings.length > 0 ? activeBuildings : DB.state.buildings;
            if (listToShow.length === 0) {
              sel.innerHTML = `<option value="">ساختمانی انتخاب نشده</option>`;
            } else {
              sel.innerHTML = listToShow.map(item =>
                `<option value="${item.id}" ${b && item.id === b.id ? 'selected' : ''}>${this.esc(item.name)} (${this.esc(item.type)})</option>`
              ).join('');
            }
          }
          const curBtn = document.getElementById('topbarCurrencyBtn');
          if (curBtn) {
            curBtn.textContent = `واحد پول: ${Num.getCurrency()}`;
          }
        },

        renderSidebar() {
          const nav = document.getElementById('sidebarNav');
          if (!nav) return;

          nav.innerHTML = MENU_CONFIG.map(group => {
            const hasChildren = group.children && group.children.length > 0;
            const isOpen = hasChildren && this.openGroupId === group.id;
            // گروه‌های دارای زیرمنو پس از انتخاب صفحه فعال/هایلایت نمی‌شوند؛
            // زیرمنو فقط با hover (دسکتاپ) یا لمس (موبایل) باز می‌شود.
            const isGroupActive = !hasChildren && this.currentPage === group.page;

            return `
              <div class="nav-group ${this.floatingMenuSuppressedGroupId === group.id ? 'menu-selection-closed' : ''}"
                   data-group-id="${group.id}"
                   onmouseenter="UI.onMenuGroupEnter('${group.id}')"
                   onfocusin="UI.onMenuGroupEnter('${group.id}')"
                   onmouseleave="UI.onMenuGroupLeave('${group.id}', event)">
                <button
                  type="button"
                  class="nav-main-btn ${isGroupActive ? 'active' : ''} ${group.isExit ? 'exit-btn' : ''}"
                  aria-expanded="${isOpen ? 'true' : 'false'}"
                  aria-label="${this.esc(group.label)}"
                  title="${this.esc(group.label)}"
                  onclick="UI.onMainMenuClick('${group.id}', this, event)"
                >
                  <span class="nav-btn-left">
                    <span class="nav-icon-wrap">
                      ${group.icon ? `
                        <img
                          src="${group.icon}"
                          alt=""
                          class="nav-icon-img"
                          onerror="this.style.display='none'; this.nextElementSibling.style.display='inline';"
                        />
                        <span style="display:none;font-size:13px;">${group.fallback}</span>
                      ` : `<span style="font-size:14px;">${group.fallback}</span>`}
                    </span>
                    <span class="nav-label">${this.esc(group.label)}</span>
                  </span>
                  ${hasChildren ? '<span class="nav-chevron">◀</span>' : ''}
                </button>
                ${hasChildren ? `
                  <div class="nav-submenu ${isOpen ? 'open' : ''}">
                    ${group.children.map(sub => `
                      <button
                        type="button"
                        class="nav-sub-btn ${this.currentPage === sub.page ? 'active' : ''}"
                        onclick="UI.onSubMenuSelect('${group.id}', '${sub.page}')"
                      >
                        ${sub.icon ? `<img src="${sub.icon}" alt="" class="nav-sub-icon" onerror="this.style.display='none'" />` : ''}
                        <span>${this.esc(sub.label)}</span>
                      </button>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('');
        },

        ensureFloatingSubmenu() {
          let panel = document.getElementById('floatingNavSubmenu');
          if (panel) return panel;
          panel = document.createElement('div');
          panel.id = 'floatingNavSubmenu';
          panel.className = 'floating-nav-submenu';
          panel.addEventListener('mouseenter', () => { if (this._menuCloseTimer) clearTimeout(this._menuCloseTimer); });
          panel.addEventListener('mouseleave', (ev) => {
            const next = ev.relatedTarget;
            if (next && document.querySelector('#sidebarNav .nav-group')?.contains(next)) return;
            this.closeFloatingSubmenu();
          });
          document.body.appendChild(panel);
          return panel;
        },

        closeFloatingSubmenu() {
          if (this._menuCloseTimer) { clearTimeout(this._menuCloseTimer); this._menuCloseTimer = null; }
          const panel = document.getElementById('floatingNavSubmenu');
          if (panel) panel.classList.remove('open');
        },

        onMenuGroupEnter(groupId) {
          if (this._menuCloseTimer) { clearTimeout(this._menuCloseTimer); this._menuCloseTimer = null; }
          const sidebarState = document.getElementById('sidebar');
          // در موبایل منو به‌صورت آکاردئونی و لمسی کار می‌کند؛ پنل شناور دسکتاپ غیرفعال است.
          if (window.innerWidth <= 768 || (sidebarState && sidebarState.classList.contains('mobile-open'))) {
            this.closeFloatingSubmenu();
            return;
          }
          const group = MENU_CONFIG.find(g => g.id === groupId);
          const sidebar = document.getElementById('sidebar');
          if (!group || !group.children || !group.children.length || !sidebar) { this.closeFloatingSubmenu(); return; }
          const groupEl = document.querySelector(`#sidebarNav .nav-group[data-group-id="${groupId}"]`);
          if (!groupEl) return;
          const panel = this.ensureFloatingSubmenu();
          panel.innerHTML = group.children.map(sub => `<button type="button" class="nav-sub-btn ${this.currentPage === sub.page ? 'active' : ''}" onclick="UI.onSubMenuSelect('${groupId}','${sub.page}')">${sub.icon ? `<img src="${sub.icon}" alt="" class="nav-sub-icon" onerror="this.style.display='none'">` : ''}<span>${this.esc(sub.label)}</span></button>`).join('');
          const rect = groupEl.getBoundingClientRect();
          const sideWidth = sidebar.getBoundingClientRect().width;
          const viewportPadding = 12;
          const availableHeight = Math.max(120, window.innerHeight - viewportPadding * 2);
          panel.style.maxHeight = `${availableHeight}px`;
          panel.style.right = `${sideWidth}px`;
          panel.style.top = 'auto';
          panel.style.bottom = 'auto';
          panel.classList.add('open');
          // پنل در امتداد همان ردیف باز می‌شود؛ برای ردیف‌های میانی مرکز پنل
          // دقیقاً روبه‌روی مرکز منوی اصلی قرار می‌گیرد. در بالا/پایین صفحه
          // جهت بازشدن به‌ترتیب پایین/بالا است و موقعیت نهایی داخل viewport می‌ماند.
          const panelHeight = Math.min(panel.scrollHeight || 260, availableHeight);
          const rowCenter = rect.top + rect.height / 2;
          let desiredTop;
          if (rowCenter < window.innerHeight * 0.34) {
            desiredTop = rect.top; // منوهای بالایی: رو به پایین
          } else if (rowCenter > window.innerHeight * 0.66) {
            desiredTop = rect.bottom - panelHeight; // منوهای پایینی: رو به بالا
          } else {
            desiredTop = rowCenter - panelHeight / 2; // منوهای میانی: دقیقاً روبه‌رو
          }
          const safeTop = Math.max(viewportPadding, Math.min(desiredTop, window.innerHeight - panelHeight - viewportPadding));
          panel.style.top = `${safeTop}px`;
          panel.style.bottom = 'auto';
          this._floatingMenuGroupId = groupId;
        },

        onMenuGroupLeave(groupId, event) {
          const panel = document.getElementById('floatingNavSubmenu');
          const next = event && event.relatedTarget;
          if (panel && next && panel.contains(next)) return;
          if (this._menuCloseTimer) clearTimeout(this._menuCloseTimer);
          this._menuCloseTimer = setTimeout(() => {
            const p = document.getElementById('floatingNavSubmenu');
            if (p && !p.matches(':hover')) this.closeFloatingSubmenu();
          }, 180);
        },

        onMainMenuClick(groupId, buttonEl, clickEvent) {
          const grp = MENU_CONFIG.find(g => g.id === groupId);
          if (!grp) return;

          const sidebarEl = document.getElementById('sidebar');
          const isMobileMenu = window.innerWidth <= 768 && sidebarEl && sidebarEl.classList.contains('mobile-open');

          if (grp.isExit) {
            Actions.exitApplication();
            return;
          }

          if (!grp.children || grp.children.length === 0) {
            this.openGroupId = null;
            this.navigate(grp.page || 'dashboard');
            return;
          }

          // دسکتاپ: زیرمنو فقط با hover در پنل شناور کنار منو باز می‌شود.
          // کلیک روی منوی اصلی نباید آکاردئون/فهرست داخلی را باز کند.
          if (!isMobileMenu) {
            this.openGroupId = null;
            if (buttonEl) buttonEl.blur();
            this.renderSidebar();
            return;
          }

          // موبایل: چون hover وجود ندارد، لمس منوی اصلی آکاردئون را باز/بسته می‌کند.
          this.openGroupId = (this.openGroupId === groupId) ? null : groupId;
          this.renderSidebar();
        },

        onSubMenuSelect(groupId, pageId) {
          this.closeFloatingSubmenu();
          const sb = document.getElementById('sidebar');
          if (sb && sb.classList.contains('collapsed')) this.floatingMenuSuppressedGroupId = groupId;
          else this.floatingMenuSuppressedGroupId = null;
          this.openGroupId = null;
          this.navigate(pageId);
        },

        navigate(pageId, pushHist = true) {
          Jalali.closePicker();
          if (pushHist && this.currentPage !== pageId) {
            this.pageHistory.push(pageId);
          }
          this.currentPage = pageId;

          const parentGrp = MENU_CONFIG.find(g => g.children && g.children.some(c => c.page === pageId));
          const sidebarEl = document.getElementById('sidebar');
          const isCollapsed = !!(sidebarEl && sidebarEl.classList.contains('collapsed'));
          if (parentGrp) {
            // در دسکتاپ پس از انتخاب زیرمنو، فهرست زیر منوی اصلی باز نماند؛
            // در موبایل آکاردئون لمسی برای دسترسی به زیرمنوها حفظ می‌شود.
            const isMobileMenu = window.innerWidth <= 768 && sidebarEl && sidebarEl.classList.contains('mobile-open');
            this.openGroupId = isMobileMenu ? parentGrp.id : null;
          } else if (pageId === 'dashboard') {
            this.openGroupId = null;
          }

          this.renderSidebar();
          this.renderCurrentPage();
          const mainMenuTab = document.getElementById('sidebarToggleTab');
          if (mainMenuTab) mainMenuTab.style.display = '';
          this.toggleMobileSidebar(false);
        },

        goBackPage() {
          Jalali.closePicker();
          if (this.pageHistory.length > 1) {
            this.pageHistory.pop();
            const prev = this.pageHistory[this.pageHistory.length - 1] || 'dashboard';
            this.navigate(prev, false);
          } else {
            this.navigate('dashboard', false);
          }
        },

        closePageToDashboard() {
          Jalali.closePicker();
          this.navigate('dashboard');
        },

        handleMenuToggle() {
          const sb = document.getElementById('sidebar');
          const tab = document.getElementById('sidebarToggleTab');
          if (window.innerWidth <= 768) {
            this.toggleMobileSidebar(!sb.classList.contains('mobile-open'));
          } else {
            const ma = document.getElementById('mainArea');
            sb.classList.toggle('collapsed');
            ma.classList.toggle('expanded');
            this.closeFloatingSubmenu();
          }
          const isOpen = window.innerWidth <= 768 ? sb.classList.contains('mobile-open') : !sb.classList.contains('collapsed');
          if (tab) {
            tab.querySelector('span').textContent = isOpen ? '‹' : '›';
            tab.setAttribute('aria-label', isOpen ? 'بستن منو' : 'باز کردن منو');
            tab.title = isOpen ? 'بستن منو' : 'باز کردن منو';
          }
        },

        toggleMobileSidebar(open) {
          const sb = document.getElementById('sidebar');
          const bd = document.getElementById('sidebarBackdrop');
          if (open) {
            sb.classList.add('mobile-open');
            bd.classList.add('show');
          } else {
            sb.classList.remove('mobile-open');
            bd.classList.remove('show');
          }
          const tab = document.getElementById('sidebarToggleTab');
          if (tab && window.innerWidth <= 768) {
            tab.querySelector('span').textContent = open ? '‹' : '›';
            tab.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
            tab.title = open ? 'بستن منو' : 'باز کردن منو';
          }
        },

        pageShell(title, subtitle, contentHtml, showWindowControls = true) {
          const showHeader = Boolean(title || subtitle || showWindowControls);
          return `
            ${showHeader ? `
              <div class="page-header-bar">
                <div class="page-title-group">
                  ${title ? `<h1>${this.esc(title)}</h1>` : ''}
                  ${subtitle ? `<p>${this.esc(subtitle)}</p>` : ''}
                </div>
                ${showWindowControls ? `
                  <div class="page-window-controls">
                    <button type="button" class="win-ctrl-btn" title="بازگشت به برگه قبلی (Esc)" aria-label="بازگشت به چپ" onclick="UI.goBackPage()">←</button>
                    <button type="button" class="win-ctrl-btn close-btn" title="بستن و بازگشت به داشبورد" aria-label="بستن برگه" onclick="UI.closePageToDashboard()">×</button>
                  </div>
                ` : ''}
              </div>
            ` : ''}
            <div>${contentHtml}</div>
          `;
        },

        renderOfficialHeader(building, docLabel, docNo, dateStr) {
          const bName = building?.name || 'ساختمان / مجتمع';
          return `
            <div class="official-doc-header">
              <div style="text-align:right;">
                <div style="font-size:17px;font-weight:800;color:#142B4A;">${this.esc(bName)}</div>
                <div style="font-size:12px;color:#4A5E78;margin-top:3px;">
                  ${this.esc(docLabel)}: <strong>${Num.formatText(docNo || '-')}</strong>
                  &nbsp;|&nbsp;
                  تاریخ: <strong>${Num.formatText(dateStr || Jalali.todayStr())}</strong>
                </div>
              </div>
              <div style="text-align:left;">
                <img
                  src="modira_assets/modira_logo.png"
                  alt="لوگوی مدیرا"
                  style="max-height:50px;width:auto;object-fit:contain;"
                  onerror="this.outerHTML='<span style=&quot;font-weight:800;color:#142B4A;font-size:15px;&quot;>MODIRA</span>'"
                />
              </div>
            </div>
          `;
        },

        renderUnifiedPrintHeader(building, centerTitleText, metaLines = []) {
          const bName = building?.name || 'ساختمان / مجتمع';
          const today = Jalali.todayStr();
          return `
            <div class="modira-unified-print-header" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:2px solid #C99B39;flex-wrap:nowrap;text-align:right;">
              <div style="flex:1;min-width:0;text-align:right;">
                <div style="font-size:17px;font-weight:800;color:#142B4A;">${this.esc(bName)}</div>
                <div style="font-size:12px;color:#4A5E78;margin-top:2px;">تاریخ تهیه: <strong>${Num.formatText(today)}</strong></div>
              </div>
              <div style="flex:0 0 auto;text-align:left;">
                <img
                  src="modira_assets/modira_logo.png"
                  alt="لوگوی مدیرا"
                  style="max-height:48px;width:auto;object-fit:contain;"
                  onerror="this.outerHTML='<span style=&quot;font-weight:800;color:#142B4A;font-size:15px;&quot;>MODIRA | مدیرا</span>'"
                />
              </div>
            </div>
            ${Array.isArray(metaLines) && metaLines.length > 0 ? `
              <div style="margin-top:8px;padding:6px 10px;background:#F8FAFD;border:1px solid #DCE3EE;border-radius:6px;font-size:11.5px;color:#142B4A;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;">
                ${metaLines.map(line => `<div>${line}</div>`).join('')}
              </div>
            ` : ''}
          `;
        },

        openModal(title, bodyHtml, footerHtml = '', wide = false) {
          Jalali.closePicker();
          const backdrop = document.getElementById('modalBackdrop');
          if (backdrop.classList.contains('open')) {
            this.modalStack.push({
              title: document.getElementById('modalTitleText').textContent,
              body: document.getElementById('modalBody').innerHTML,
              footer: document.getElementById('modalFooter').innerHTML,
              wide: document.getElementById('modalBox').classList.contains('wide'),
              receiptLayout: document.getElementById('modalBox').classList.contains('receipt-layout')
            });
          }
          document.getElementById('modalTitleText').textContent = title;
          document.getElementById('modalBody').innerHTML = bodyHtml;
          document.getElementById('modalFooter').innerHTML = footerHtml;
          const box = document.getElementById('modalBox');
          box.classList.remove('receipt-layout');
          box.classList.toggle('wide', Boolean(wide));
          backdrop.classList.add('open');

          box.querySelectorAll('.money-live-field').forEach(inp => Num.bindLiveFormat(inp));
        },

        handleModalBack() {
          Jalali.closePicker();
          if (this.modalStack.length > 0) {
            const prev = this.modalStack.pop();
            document.getElementById('modalTitleText').textContent = prev.title;
            document.getElementById('modalBody').innerHTML = prev.body;
            document.getElementById('modalFooter').innerHTML = prev.footer;
            document.getElementById('modalBox').classList.toggle('wide', prev.wide);
            document.getElementById('modalBox').classList.toggle('receipt-layout', Boolean(prev.receiptLayout));
          } else {
            this.closeModal();
          }
        },

        closeModal() {
          Jalali.closePicker();
          this.modalStack = [];
          document.getElementById('modalBackdrop').classList.remove('open');
        },

        openPrintPreview(titleText, innerHtml, metaLines = []) {
          const overlay = document.getElementById('printOverlay');
          const paper = document.getElementById('printA4Content');
          if (!overlay || !paper) return;
          const b = DB.activeBuilding();

          const temp = document.createElement('div');
          temp.innerHTML = innerHtml;
          temp.querySelectorAll('.no-print, button, select, input').forEach(el => el.remove());
          const alreadyHasHeader = temp.querySelector('.official-doc-header') || temp.querySelector('.modira-unified-print-header');
          const reportHeader = alreadyHasHeader ? '' : this.renderUnifiedPrintHeader(b, titleText, metaLines);
          paper.classList.remove('print-landscape');
          paper.innerHTML = `
            ${reportHeader ? `<div class="print-report-heading">${reportHeader}</div>` : ''}
            <div class="print-report-content">${temp.innerHTML}</div>
            <div class="print-report-footer">
              <span>تهیه شده در نرم‌افزار جامع مدیریت ساختمان مدیرا (MODIRA)</span>
              <span>تاریخ و ساعت چاپ: ${Num.formatText(Jalali.todayStr())} — ${Num.formatText(Jalali.nowTimeStr())}</span>
            </div>
          `;
          overlay.classList.add('open');
          requestAnimationFrame(() => {
            /* صفحه‌بندی به موتور چاپ مرورگر سپرده می‌شود تا همه ردیف‌های همه جدول‌ها
               در تعداد صفحات لازم A4 چاپ شوند و هیچ ردیفی با تخمین ارتفاع حذف نشود. */
            this.configurePrintPageSize(paper, titleText);
          });
        },

        configurePrintPageSize(paper, titleText = '') {
          if (!paper) return;

          /* جهت صفحه فقط یک‌بار برای کل گزارش تعیین می‌شود؛ هیچ عنصر داخلی
             اجازه تغییر جهت صفحات میانی را ندارد. دفتر روزنامه به‌دلیل ستون‌های
             متعدد همیشه در قطع A4 افقی چاپ می‌شود. */
          const isJournal = /دفتر\s*روزنامه/.test(String(titleText || ''));
          const printablePortraitWidth = 180 * (96 / 25.4);
          const hasWideContent = Array.from(paper.querySelectorAll('table, .table-wrap, .table-responsive'))
            .some(el => {
              const style = window.getComputedStyle(el);
              const minWidth = parseFloat(style.minWidth) || 0;
              return Math.max(el.scrollWidth || 0, minWidth) > printablePortraitWidth + 8;
            });
          /* جهت صفحه فقط یک بار برای کل گزارش تعیین می‌شود.
             دفتر روزنامه همیشه A4 پرتره است؛ عرض جدول و ستون‌ها در همین عرض مهار می‌شود
             تا مرورگر برای صفحات میانی مجبور به تغییر جهت یا بزرگ‌نمایی نشود. */
          const landscape = isJournal ? false : hasWideContent;
          paper.classList.toggle('print-landscape', landscape);
          paper.classList.toggle('print-journal', isJournal);
          paper.dataset.printOrientation = landscape ? 'landscape' : 'portrait';

          /* یک @page واحد برای کل سند چاپی تزریق می‌شود. استفاده از page name
             روی عناصر مختلف باعث تغییر ناخواسته جهت در میانه گزارش می‌شد. */
          let pageStyle = document.getElementById('modiraDynamicPrintPageStyle');
          if (!pageStyle) {
            pageStyle = document.createElement('style');
            pageStyle.id = 'modiraDynamicPrintPageStyle';
            document.head.appendChild(pageStyle);
          }
          pageStyle.textContent = landscape
            ? '@media print { @page { size: A4 landscape; margin: 10mm 12mm 13mm; @bottom-center { content: "صفحه " counter(page) " از " counter(pages); color: #5A6D85; font-family: Vazirmatn, Tahoma, sans-serif; font-size: 9pt; } } }'
            : '@media print { @page { size: A4 portrait; margin: 12mm 10mm 15mm; @bottom-center { content: "صفحه " counter(page) " از " counter(pages); color: #5A6D85; font-family: Vazirmatn, Tahoma, sans-serif; font-size: 9pt; } } }';
        },

        closePrintOverlay() {
          const overlay = document.getElementById('printOverlay');
          if (overlay) overlay.classList.remove('open');
        },

        printCurrentModal() {
          const modalBodyEl = document.getElementById('modalBody');
          if (!modalBodyEl) return;
          const titleText = document.getElementById('modalTitleText')?.textContent || 'گزارش رسمی مدیرا';
          const temp = document.createElement('div');
          temp.innerHTML = modalBodyEl.innerHTML;
          temp.querySelectorAll('.no-print, button').forEach(el => el.remove());
          this.openPrintPreview(titleText, temp.innerHTML);
        },

        printCurrentPage(pageTitle = 'گزارش سیستم مدیرا', customHtml = null, metaLines = []) {
          if (customHtml) {
            this.openPrintPreview(pageTitle, customHtml, metaLines);
            return;
          }
          const mainEl = document.getElementById('mainContent');
          if (!mainEl) return;
          const temp = document.createElement('div');
          temp.innerHTML = mainEl.innerHTML;
          temp.querySelectorAll('.no-print, .page-header-bar, .toolbar-bar, button, select, input').forEach(el => el.remove());
          this.openPrintPreview(pageTitle, temp.innerHTML, metaLines);
        },

        requireActiveBuilding() {
          const b = DB.activeBuilding();
          if (!b) {
            document.getElementById('mainContent').innerHTML = this.pageShell(
              'ابتدا ساختمان را تعریف کنید',
              'برای ثبت اطلاعات مالی، واحدها و گزارش‌گیری ابتدا یک ساختمان فعال ایجاد نمایید.',
              `
                <div class="card" style="text-align:center;padding:32px;">
                  <p style="margin-bottom:14px;font-size:14px;">هنوز هیچ ساختمانی در سیستم ثبت نشده است.</p>
                  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                    <button type="button" class="btn btn-teal" onclick="Modals.buildingForm()">+ افزودن ساختمان جدید</button>
                    <button type="button" class="btn btn-outline" onclick="SampleData.confirmLoadSample()">بارگذاری داده‌های نمونه</button>
                  </div>
                </div>
              `
            );
            return null;
          }
          return b;
        },

        renderCurrentPage() {
          this.updateHeaderInfo();
          const map = {
            dashboard: () => Pages.dashboard(),
            def_buildings: () => Pages.buildings(),
            def_units: () => Pages.units(),
            def_persons: () => Pages.persons(),
            def_contractors: () => Pages.contractors(),
            def_accounts: () => Pages.accounts(),
            def_expense_heads: () => Pages.expenseHeads(),
            chg_issue: () => Pages.chargeIssueManual(),
            chg_issue_manual: () => Pages.chargeIssueManual(),
            chg_issue_auto: () => Pages.chargeIssueAutomatic(),
            chg_history: () => Pages.chargeHistory(),
            chg_discounts: () => Pages.chargeDiscounts(),
            fin_receipts: () => Pages.receipts(),
            fin_payments: () => Pages.payments(),
            fin_expenses: () => Pages.expenses(),
            fin_transfers: () => Pages.transfers(),
            fin_person_transfers: () => Pages.personTransfers(),
            rep_journal: () => Pages.reportJournal(),
            rep_debtors: () => Pages.reportDebtors(),
            rep_contractors: () => Pages.reportContractors(),
            rep_accounts: () => Pages.reportAccounts(),
            rep_expenses: () => Pages.reportExpenses(),
            rep_expense_allocation: () => Pages.reportExpenseAllocation(),
            rep_receipts: () => Pages.reportReceipts(),
            rep_charges: () => Pages.reportCharges(),
            rep_audit: () => Pages.reportAudit(),
            ai_forecast: () => Pages.aiForecast(),
            ai_tasks: () => Pages.tasks(),
            ai_repairs: () => Pages.repairs(),
            ai_notices: () => Pages.notices(),
            ai_documents: () => Pages.documents(),
            ai_rules: () => Pages.rules(),
            set_general: () => Pages.settingsGeneral(),
            set_backup: () => Pages.settingsBackup(),
            set_sample: () => Pages.settingsSample()
          };
          const fn = map[this.currentPage] || map.dashboard;
          fn();
        }
      };

      /* ======================================================================
         ۹. صفحات کامل نرم‌افزار (Pages)
         ====================================================================== */
      const Pages = {
        dashboard() {
          const b = DB.activeBuilding();
          const root = document.getElementById('mainContent');

          if (!b) {
            root.innerHTML = UI.pageShell(
              'داشبورد مدیریتی مدیرا',
              'نرم‌افزار جامع مدیریت ساختمان، شارژ و حسابداری (پایگاه داده خالی و آماده ثبت اطلاعات)',
              `
                <div class="card" style="text-align:center;padding:36px 20px;">
                  <h2 style="font-size:18px;margin-bottom:8px;">به نرم‌افزار مدیریت ساختمان «مدیرا» خوش آمدید</h2>
                  <p style="color:var(--text-muted);margin-bottom:20px;">پایگاه داده در وضعیت خالی و تمیز آماده بهره‌برداری است. می‌توانید ساختمان خود را تعریف کنید یا در صورت تمایل داده‌های نمونه را بارگذاری نمایید.</p>
                  <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
                    <button type="button" class="btn btn-teal" onclick="Modals.buildingForm()">+ تعریف اولین ساختمان</button>
                    <button type="button" class="btn btn-primary" onclick="SampleData.confirmLoadSample()">بارگذاری داده‌های نمونه (۲ ساختمان)</button>
                  </div>
                </div>
              `,
              false
            );
            return;
          }

          const s = FinanceEngine.getBuildingSummary(b.id);
          const issuedChargeAmount = Math.max(0, Number(s.netCharged || 0));
          const collectedChargeAmount = Math.min(issuedChargeAmount, Math.max(0, Number(s.totalChargeReceipts || 0)));
          const uncollectedChargeAmount = Math.max(0, issuedChargeAmount - collectedChargeAmount);
          const collectionRatePct = issuedChargeAmount > 0 ? (collectedChargeAmount / issuedChargeAmount) * 100 : 0;
          const colRatePct = Math.round(collectionRatePct);
          const uncolRatePct = Math.max(0, 100 - colRatePct);

          root.innerHTML = UI.pageShell(
            '',
            '',
            `
              <div class="dashboard-banner">
                <img src="modira_assets/modira_banner.png" alt="" class="dashboard-banner-img" onerror="this.style.display='none';" />
                <div class="dashboard-banner-content">
                  <div>
                    <div class="banner-building-title">${UI.esc(b.name)}</div>
                    <div class="banner-building-counts">تعداد واحد: <strong>${Num.format(DB.forBuilding('units', b.id).filter(u => u.active !== false).length)}</strong> واحد &nbsp;&nbsp; | &nbsp;&nbsp; تعداد ساکنین: <strong>${Num.format(DB.forBuilding('units', b.id).filter(u => u.active !== false).reduce((sum, u) => sum + Number(u.residentsCount || 0), 0))}</strong> نفر</div>
                    <div class="banner-building-meta">
                      نوع ساختمان: ${UI.esc(b.type || '-')} 
                      &nbsp;|&nbsp;
                      شروع دوره مالی: ${Num.formatText(b.startDate || '-')} 
                      &nbsp;|&nbsp;
                      دفاتر مالی مستقل فعال
                    </div>
                  </div>
                  <button type="button" class="btn btn-yellow btn-sm no-print" onclick="Pages._printFullDashboard('${b.id}')">🖨️ چاپ داشبورد</button>
                </div>
              </div>

              <div class="kpi-grid-4 dashboard-summary-kpis">
                <div class="kpi-card success">
                  <div class="kpi-title">مجموع کل دریافتی شارژ + درآمد ساختمان</div>
                  <div class="kpi-value" style="color:var(--success);">${Num.money(s.totalReceipts)}</div>
                  <div class="kpi-sub">کل دریافتی‌های ثبت‌شده</div>
                </div>
                <div class="kpi-card danger">
                  <div class="kpi-title">مجموع کل هزینه‌های ثبت‌شده</div>
                  <div class="kpi-value" style="color:var(--danger);">${Num.money(s.totalRecordedExpenses)}</div>
                  <div class="kpi-sub">پرداخت‌شده به پیمانکاران: ${Num.money(s.totalPaidExpenses)}</div>
                </div>
                <div class="kpi-card gold">
                  <div class="kpi-title">موجودی کل حساب‌ها و صندوق</div>
                  <div class="kpi-value">${Num.money(s.totalAccountsBalance)}</div>
                  <div class="kpi-sub">مانده بدهی کل واحدها: ${Num.money(s.totalDebt)}</div>
                </div>
                <div class="kpi-card navy">
                  <div class="kpi-title">درخواست‌های تعمیرات باز</div>
                  <div class="kpi-value">${Num.format(s.openRepairsCount)} مورد</div>
                  <div class="kpi-sub"><a href="javascript:void(0)" onclick="UI.navigate('ai_repairs')" style="color:var(--teal-dark);font-weight:700;">مشاهده و پیگیری تعمیرات ←</a></div>
                </div>
              </div>

              <div class="dash-two-col">
                <div class="card charge-status-card">
                  <div class="charge-donut-layout">
                    <div class="charge-donut-left">
                      <div class="charge-donut-3d" style="--collected:${Math.max(0,Math.min(100,collectionRatePct))}%;" role="img" aria-label="وصول شده ${colRatePct} درصد، وصول نشده ${uncolRatePct} درصد">
                        <div class="charge-donut-hole">
                          <strong>${Num.format(colRatePct)}٪</strong>
                        </div>
                      </div>
                    </div>
                    <div class="charge-donut-stats" aria-label="خلاصه وضعیت شارژ">
                      <div class="charge-stat charge-stat-issued"><span>شارژ صادره</span><strong>${Num.money(issuedChargeAmount)}</strong></div>
                      <div class="charge-stat charge-stat-collected"><span>شارژ وصول‌شده</span><strong>${Num.money(collectedChargeAmount)}</strong></div>
                      <div class="charge-stat charge-stat-uncollected"><span>شارژ وصول‌نشده</span><strong>${Num.money(uncollectedChargeAmount)}</strong></div>
                    </div>
                  </div>
                </div>

                <div class="card">
                  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                    <h3 style="font-size:15px;font-weight:800;">واحدهای با بیشترین بدهی</h3>
                    <button type="button" class="btn btn-outline btn-sm" onclick="UI.navigate('rep_debtors')">مشاهده فهرست کامل</button>
                  </div>
                  ${s.top3Debtors.length === 0
                    ? `<p style="color:var(--success);font-weight:700;padding:18px 0;">تمام واحدهای این ساختمان در وضعیت تسویه یا بستانکار هستند.</p>`
                    : `
                      <div class="table-wrap">
                        <table style="min-width:0;">
                          <thead>
                            <tr>
                              <th>رتبه</th>
                              <th>واحد</th>
                              <th>مالک</th>
                      <th>مستأجر</th>
                              <th>مبلغ بدهی</th>
                              <th>عملیات</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${s.top3Debtors.map((d, idx) => {
                              const owner = DB.state.persons.find(p => p.id === d.unit.ownerId);
                              const tenant = DB.state.persons.find(p => p.id === d.unit.tenantId);
                              return `
                                <tr>
                                  <td><span class="badge-pill badge-danger">${Num.format(idx + 1)}</span></td>
                                  <td><strong>واحد ${Num.formatText(d.unit.unitNumber)}</strong></td>
                                  <td>${UI.esc(owner?.fullName || '-')}</td>
                                  <td>${tenant ? UI.esc(tenant.fullName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                                  <td><span class="amt-debtor-black">${Num.money(d.ledger.balance)}</span></td>
                                  <td><button type="button" class="btn btn-teal btn-sm" onclick="Modals.unitLedger('${d.unit.id}')">مشاهده کارتکس مالی</button></td>
                                </tr>
                              `;
                            }).join('')}
                          </tbody>
                        </table>
                      </div>
                    `
                  }
                </div>
              </div>

              <div class="dash-two-col">
                <div class="card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
                    <h3 style="font-size:15px;font-weight:800;">تحلیل هزینه‌ها بر اساس گروه‌ها</h3>
                    <div class="no-print" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <select id="dashExpPeriod" class="form-control" style="width:auto;padding:4px 8px;font-size:11.5px;" onchange="Pages._onDashExpPeriodChange('${b.id}')">
                        <option value="all">کل دوره مالی</option>
                        <option value="thisMonth">ماه جاری</option>
                        <option value="last3">۳ ماه اخیر</option>
                        <option value="custom">بازه سفارشی</option>
                      </select>
                      <button type="button" class="btn btn-outline btn-sm" style="padding:4px 8px;font-size:11px;" onclick="Pages._printDashExpenseReport('${b.id}')">🖨️ چاپ گزارش</button>
                    </div>
                  </div>
                  <div id="dashExpCustomRange" class="no-print" style="display:none;margin-bottom:10px;gap:6px;flex-wrap:wrap;align-items:flex-end;">
                    <div style="min-width:130px;">
                      <label style="font-size:11px;font-weight:700;color:var(--text-muted);">از تاریخ</label>
                      ${Jalali.renderField('dashExpFrom', b.startDate || `${Jalali.todayParts().jy}/01/01`)}
                    </div>
                    <div style="min-width:130px;">
                      <label style="font-size:11px;font-weight:700;color:var(--text-muted);">تا تاریخ</label>
                      ${Jalali.renderField('dashExpTo', Jalali.todayStr())}
                    </div>
                    <button type="button" class="btn btn-teal btn-sm" onclick="Pages._renderDashExpenseBreakdown('${b.id}')">اعمال</button>
                  </div>
                  <div id="dashExpenseBreakdown"></div>
                </div>

                <div class="card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
                    <h3 style="font-size:15px;font-weight:800;">نمودار ستونی گردش مالی ساختمان</h3>
                    <div class="no-print" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <select id="dashCashflowPeriod" class="form-control" style="width:auto;padding:4px 8px;font-size:11.5px;" onchange="Pages._onDashCashflowPeriodChange('${b.id}')">
                        <option value="all">کل دوره مالی</option>
                        <option value="last3">۳ ماه اخیر</option>
                        <option value="last6">۶ ماه اخیر</option>
                        <option value="custom">بازه سفارشی</option>
                      </select>
                      <button type="button" class="btn btn-outline btn-sm" style="padding:4px 8px;font-size:11px;" onclick="Pages._printDashCashflowReport('${b.id}')">🖨️ چاپ / PDF</button>
                    </div>
                  </div>
                  <div id="dashCfCustomRange" class="no-print" style="display:none;margin-bottom:10px;gap:6px;flex-wrap:wrap;align-items:flex-end;">
                    <div style="min-width:130px;">
                      <label style="font-size:11px;font-weight:700;color:var(--text-muted);">از تاریخ</label>
                      ${Jalali.renderField('dashCfFrom', b.startDate || `${Jalali.todayParts().jy}/01/01`)}
                    </div>
                    <div style="min-width:130px;">
                      <label style="font-size:11px;font-weight:700;color:var(--text-muted);">تا تاریخ</label>
                      ${Jalali.renderField('dashCfTo', Jalali.todayStr())}
                    </div>
                    <button type="button" class="btn btn-teal btn-sm" onclick="Pages._renderDashCashflow('${b.id}')">اعمال</button>
                  </div>
                  <div id="dashCashflowChart"></div>
                </div>
              </div>
            `,
            false
          );

          this._renderDashExpenseBreakdown(b.id);
          this._renderDashCashflow(b.id);
        },

        _onDashExpPeriodChange(buildingId) {
          const val = document.getElementById('dashExpPeriod')?.value || 'all';
          const box = document.getElementById('dashExpCustomRange');
          if (box) box.style.display = val === 'custom' ? 'flex' : 'none';
          this._renderDashExpenseBreakdown(buildingId);
        },

        _renderDashExpenseBreakdown(buildingId) {
          const cont = document.getElementById('dashExpenseBreakdown');
          if (!cont) return;
          const b = DB.state.buildings.find(x => x.id === buildingId);
          const period = document.getElementById('dashExpPeriod')?.value || 'all';
          const today = Jalali.todayStr();
          const tp = Jalali.todayParts();
          let fromD = '';
          let toD = '';

          if (period === 'thisMonth') {
            fromD = `${tp.jy}/${String(tp.jm).padStart(2, '0')}/01`;
            toD = today;
          } else if (period === 'last3') {
            fromD = Jalali.addDays(today, -90);
            toD = today;
          } else if (period === 'custom') {
            fromD = Jalali.normalize(document.getElementById('dashExpFrom')?.value || '');
            toD = Jalali.normalize(document.getElementById('dashExpTo')?.value || '');
          } else {
            fromD = b?.startDate || '';
            toD = today;
          }

          const exps = DB.forBuilding('expenses', buildingId).filter(e => Jalali.isInRange(e.date, fromD, toD));
          const total = exps.reduce((sum, e) => sum + Number(e.amount || 0), 0);

          this._lastDashExpState = { buildingId, period, fromD, toD, total, items: [] };

          if (exps.length === 0 || total <= 0) {
            cont.innerHTML = `<p style="color:var(--text-muted);padding:16px 0;">در بازه زمانی انتخاب‌شده هزینه‌ای برای نمایش وجود ندارد.</p>`;
            return;
          }

          const byGroup = {};
          exps.forEach(e => {
            const gId = e.groupId || 'eg_220';
            byGroup[gId] = (byGroup[gId] || 0) + Number(e.amount || 0);
          });

          const palette = ['#21B8A8', '#142B4A', '#C99B39', '#3B82F6', '#D9534F', '#8B5CF6', '#10B981'];
          const sorted = Object.entries(byGroup).sort((a, z) => z[1] - a[1]);
          if (!this._dashExpenseExpanded) this._dashExpenseExpanded = {};
          const parsedItems = [];
          const rows = sorted.map(([gId, amt], idx) => {
            const grp = DB.state.expenseGroups.find(g => g.id === gId);
            const grpTitle = grp ? `${Num.formatText(grp.code)} - ${grp.title}` : 'سایر هزینه‌ها';
            const pct = Math.round((amt / total) * 100);
            const col = palette[idx % palette.length];
            const expanded = !!this._dashExpenseExpanded[gId];
            const groupExps = exps.filter(e => (e.groupId || 'eg_220') === gId);
            const headTotals = {};
            groupExps.forEach(e => {
              const hId = e.headId || 'unassigned';
              headTotals[hId] = (headTotals[hId] || 0) + Number(e.amount || 0);
            });
            const heads = Object.entries(headTotals).sort((a,z) => z[1] - a[1]).map(([hId, headAmount]) => {
              const head = DB.state.expenseHeads.find(h => h.id === hId);
              const code = head?.code || 'بدون کد';
              const title = head?.title || 'سرفصل ثبت‌نشده';
              return `<div class="dash-exp-head-row"><span class="dash-exp-head-code">${UI.esc(code)}</span><span class="dash-exp-head-title">${UI.esc(title)}</span><strong>${Num.money(headAmount)}</strong></div>`;
            }).join('');
            const headItems = Object.entries(headTotals).sort((a,z) => z[1] - a[1]).map(([hId, headAmount]) => {
              const head = DB.state.expenseHeads.find(h => h.id === hId);
              return { code: head?.code || 'بدون کد', title: head?.title || 'سرفصل ثبت‌نشده', amount: headAmount };
            });
            parsedItems.push({ grpTitle, amt, pct, heads: headItems });
            return `
              <div class="dash-exp-group" style="--dash-exp-color:${col};">
                <div class="dash-exp-chart-row">
                  <button type="button" class="dash-exp-group-row" aria-expanded="${expanded}" onclick="Pages._toggleDashExpenseGroup('${UI.esc(gId)}','${buildingId}')">
                    <span class="dash-exp-plus" aria-hidden="true">${expanded ? '−' : '+'}</span>
                    <span class="dash-exp-group-name">${UI.esc(grpTitle)}</span>
                  </button>
                  <div class="dash-exp-bar" role="img" aria-label="${UI.esc(grpTitle)}: ${Num.format(pct)} درصد از کل هزینه‌ها"><span style="width:${pct}%;"></span></div>
                  <strong class="dash-exp-amount">${Num.money(amt)} <small>(${Num.format(pct)}٪)</small></strong>
                </div>
                ${expanded ? `<div class="dash-exp-heads">${heads || '<div class="dash-exp-head-row">سرفصلی برای این گروه ثبت نشده است.</div>'}</div>` : ''}
              </div>
            `;
          }).join('');

          this._lastDashExpState.items = parsedItems;
          cont.innerHTML = `<div class="dash-exp-groups">${rows}</div>` + `
            <div style="border-top:1px solid var(--border-color);padding-top:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:12.5px;font-weight:800;">
              <span>جمع کل هزینه‌های بازه:</span>
              <span style="color:var(--danger);">${Num.money(total)}</span>
            </div>
          `;
        },

        _toggleDashExpenseGroup(groupId, buildingId) {
          if (!this._dashExpenseExpanded) this._dashExpenseExpanded = {};
          this._dashExpenseExpanded[groupId] = !this._dashExpenseExpanded[groupId];
          this._renderDashExpenseBreakdown(buildingId);
        },

        _printDashExpenseReport(buildingId) {
          const b = DB.state.buildings.find(x => x.id === buildingId);
          const st = this._lastDashExpState || { items: [], total: 0, fromD: '-', toD: '-' };
          const reportHtml = `
            <div style="direction:rtl;text-align:right;">
              ${st.items.length === 0 ? '<p style="text-align:center;">داده‌ای در این بازه ثبت نشده است.</p>' : st.items.map((it, idx) => `
                <section style="margin:0 0 16px;page-break-inside:avoid;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
                  <div style="display:flex;justify-content:space-between;gap:12px;padding:10px;background:#eaf1f7;font-weight:800;">
                    <span>${Num.format(idx + 1)}. ${UI.esc(it.grpTitle)}</span>
                    <span>${Num.money(it.amt)} (${Num.format(it.pct)}٪)</span>
                  </div>
                  <table style="width:100%;border-collapse:collapse;">
                    <thead><tr><th style="text-align:right;padding:7px;border-bottom:1px solid #ddd;">کد سرفصل</th><th style="text-align:right;padding:7px;border-bottom:1px solid #ddd;">عنوان سرفصل</th><th style="text-align:left;padding:7px;border-bottom:1px solid #ddd;">مبلغ</th></tr></thead>
                    <tbody>${(it.heads || []).map(h => `<tr><td style="padding:7px;border-bottom:1px solid #eee;">${UI.esc(h.code)}</td><td style="padding:7px;border-bottom:1px solid #eee;">${UI.esc(h.title)}</td><td style="padding:7px;text-align:left;border-bottom:1px solid #eee;">${Num.money(h.amount)}</td></tr>`).join('') || '<tr><td colspan="3" style="padding:8px;">سرفصلی برای این گروه ثبت نشده است.</td></tr>'}</tbody>
                  </table>
                </section>`).join('')}
              <div style="display:flex;justify-content:space-between;padding:12px 4px;border-top:2px solid #333;font-weight:900;"><span>جمع کل هزینه‌های بازه</span><span>${Num.money(st.total)}</span></div>
            </div>`;
          UI.printCurrentPage(
            `تحلیل هزینه‌های ساختمان بر اساس گروه‌های هزینه‌ای (${UI.esc(b?.name || '')})`,
            reportHtml,
            [`بازه زمانی: از <strong>${Num.formatText(st.fromD || '-')}</strong> تا <strong>${Num.formatText(st.toD || '-')}</strong>`]
          );
        },

        _printChargeCollectionReport(buildingId) {
          const b = DB.state.buildings.find(x => x.id === buildingId);
          const s = FinanceEngine.getBuildingSummary(buildingId);
          const issued = Math.max(0, Number(s.netCharged || 0));
          const collected = Math.max(0, Number(s.totalChargeReceipts || 0));
          const uncollected = Math.max(0, issued - collected);
          const pct = issued > 0 ? Math.max(0, Math.min(100, (collected / issued) * 100)) : 0;
          const rounded = Math.round(pct);
          const html = `
            <div style="direction:rtl;font-family:inherit;max-width:1000px;margin:18px auto;">
              <div style="display:grid;grid-template-columns:40% 60%;align-items:stretch;min-height:380px;border:1px solid #222;direction:ltr;">
                <div style="display:flex;align-items:center;justify-content:center;padding:18px;">
                  <div style="width:min(300px,30vw);height:min(300px,30vw);min-width:170px;min-height:170px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#568638 0 ${pct}%,#ed1717 ${pct}% 100%);">
                    <div style="width:70%;height:70%;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:clamp(30px,4vw,48px);font-weight:500;color:#111;direction:ltr;">${Num.format(rounded)}%</div>
                  </div>
                </div>
                <div style="display:grid;grid-template-rows:repeat(3,1fr);direction:rtl;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 22px;background:#08a9df;color:#fff;border:1px solid #222;font-size:clamp(15px,2vw,23px);font-weight:800;"><span>شارژ صادره</span><strong>${Num.money(issued)}</strong></div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 22px;background:#70a943;color:#fff;border:1px solid #222;font-size:clamp(15px,2vw,23px);font-weight:800;"><span>شارژ وصول شده</span><strong>${Num.money(collected)}</strong></div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 22px;background:#e60000;color:#fff;border:1px solid #222;font-size:clamp(15px,2vw,23px);font-weight:800;"><span>شارژ وصول نشده</span><strong>${Num.money(uncollected)}</strong></div>
                </div>
              </div>
            </div>`;
          UI.printCurrentPage(`گزارش وصولی شارژ — ${UI.esc(b?.name || '')}`, html, [`درصد وصول شارژ: <strong>${Num.format(rounded)}٪</strong>`]);
        },

        _printFullDashboard(buildingId) {
          const b = DB.state.buildings.find(x => x.id === buildingId);
          const mainEl = document.getElementById('mainContent');
          if (!mainEl) return;
          const clone = mainEl.cloneNode(true);
          clone.querySelectorAll('.no-print, button, select').forEach(el => el.remove());
          UI.printCurrentPage(`گزارش جامع داشبورد (${UI.esc(b?.name || '')})`, clone.innerHTML);
        },

        _onDashCashflowPeriodChange(buildingId) {
          const val = document.getElementById('dashCashflowPeriod')?.value || 'all';
          const box = document.getElementById('dashCfCustomRange');
          if (box) box.style.display = val === 'custom' ? 'flex' : 'none';
          this._renderDashCashflow(buildingId);
        },

        _renderDashCashflow(buildingId) {
          const cont = document.getElementById('dashCashflowChart');
          if (!cont) return;
          const b = DB.state.buildings.find(x => x.id === buildingId);
          const periodMode = document.getElementById('dashCashflowPeriod')?.value || 'all';
          const tp = Jalali.todayParts();
          const today = Jalali.todayStr();
          let months = [];
          const buildRangeMonths = (fromStr, toStr) => {
            const fp = Jalali.parse(fromStr) || { jy: tp.jy, jm: 1, jd: 1 };
            const ep = Jalali.parse(toStr) || tp;
            const list = []; let y = fp.jy, m = fp.jm, guard = 0;
            while ((y < ep.jy || (y === ep.jy && m <= ep.jm)) && guard < 36) {
              list.push(`${y}/${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } guard++;
            }
            return list;
          };
          if (periodMode === 'last3' || periodMode === 'last6') {
            const count = periodMode === 'last3' ? 3 : 6;
            for (let i=count-1;i>=0;i--) { let m=tp.jm-i,y=tp.jy; while(m<=0){m+=12;y--;} months.push(`${y}/${String(m).padStart(2,'0')}`); }
          } else if (periodMode === 'custom') {
            const f=Jalali.normalize(document.getElementById('dashCfFrom')?.value||'')||`${tp.jy}/01/01`;
            const t=Jalali.normalize(document.getElementById('dashCfTo')?.value||'')||today; months=buildRangeMonths(f,t);
          } else { months=buildRangeMonths(b?.startDate||`${tp.jy}/01/01`,today); }
          if (!months.length) months=[`${tp.jy}/${String(tp.jm).padStart(2,'0')}`];
          const bRec=DB.forBuilding('receipts',buildingId), bExp=DB.forBuilding('expenses',buildingId);
          const currentBalance=Number(FinanceEngine.getBuildingSummary(buildingId).totalAccountsBalance||0);
          const series=months.map(ym=>{
            const recSum=bRec.filter(r=>(r.date||'').startsWith(ym)).reduce((a,r)=>a+Number(r.amount||0),0);
            const expSum=bExp.filter(e=>(e.date||'').startsWith(ym)).reduce((a,e)=>a+Number(e.amount||0),0);
            const mNum=parseInt(ym.split('/')[1],10);
            return {ym,label:`${JALALI_MONTHS[mNum-1]} ${Num.toDisplayDigits(ym.slice(2,4))}`,recSum,expSum,balance:currentBalance,net:recSum-expSum};
          });
          this._lastDashCashflowState={buildingId,series};
          if (!series.some(x=>x.recSum||x.expSum||x.balance)) { cont.innerHTML='<p style="color:var(--text-muted);padding:18px 0;text-align:center;">داده‌ای برای رسم نمودار گردش مالی در این بازه ثبت نشده است.</p>'; return; }
          const W=760,H=270,L=76,R=18,T=18,B=48,PW=W-L-R,PH=H-T-B;
          const max=Math.max(1,...series.flatMap(x=>[x.recSum,x.expSum,x.balance]));
          const y=v=>T+PH-(v/max)*PH;
          let grid=''; for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);grid+=`<line x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}" stroke="var(--border-color)" stroke-dasharray="3,3"/><text x="${L-8}" y="${yy+4}" text-anchor="end" fill="var(--text-muted)" font-size="10">${Num.money(Math.round(v),false)}</text>`;}
          const slot=PW/series.length, bw=Math.min(22,slot*.22);
          let bars='';
          series.forEach((x,i)=>{
            const cx=L+slot*(i+.5), vals=[x.recSum,x.expSum,x.balance], colors=['#20a464','#e5484d','#3478c8'];
            vals.forEach((v,j)=>{const xx=cx+(j-1)*(bw+3)-bw/2, yy=y(v), hh=Math.max(1,T+PH-yy);bars+=`<rect x="${xx}" y="${yy}" width="${bw}" height="${hh}" rx="3" fill="${colors[j]}"><title>${x.label}: ${['دریافتی','هزینه','موجودی حساب‌ها'][j]} ${Num.money(v)}</title></rect>`;});
            bars+=`<text x="${cx}" y="${H-13}" text-anchor="middle" fill="var(--text-secondary)" font-size="10" font-weight="700">${x.label}</text>`;
          });
          cont.innerHTML=`<div style="display:flex;gap:14px;font-size:11.5px;margin-bottom:8px;flex-wrap:wrap;color:var(--text-secondary);"><span><i style="display:inline-block;width:10px;height:10px;background:#20a464;margin-left:5px"></i>دریافتی</span><span><i style="display:inline-block;width:10px;height:10px;background:#e5484d;margin-left:5px"></i>هزینه‌ها</span><span><i style="display:inline-block;width:10px;height:10px;background:#3478c8;margin-left:5px"></i>موجودی حساب‌ها و صندوق</span></div><div style="width:100%;overflow-x:auto"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;min-width:520px;display:block">${grid}<line x1="${L}" y1="${T}" x2="${L}" y2="${T+PH}" stroke="var(--border-strong)"/><line x1="${L}" y1="${T+PH}" x2="${W-R}" y2="${T+PH}" stroke="var(--border-strong)"/>${bars}</svg></div>`;
        },

        _printDashCashflowReport(buildingId) {
          const b = DB.state.buildings.find(x => x.id === buildingId);
          const series = this._lastDashCashflowState?.series || [];
          let sumRec = 0, sumExp = 0;
          const tableHtml = `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ردیف</th>
                    <th>دوره / ماه</th>
                    <th>دریافتی (وصولی)</th>
                    <th>هزینه‌های ثبت‌شده</th>
                    <th>خالص گردش مالی</th>
                  </tr>
                </thead>
                <tbody>
                  ${series.map((s, idx) => {
                    sumRec += s.recSum;
                    sumExp += s.expSum;
                    return `
                      <tr>
                        <td>${Num.format(idx + 1)}</td>
                        <td>${UI.esc(s.label)}</td>
                        <td style="color:#1E9E63;font-weight:700;">${Num.money(s.recSum)}</td>
                        <td style="color:#D9534F;font-weight:700;">${Num.money(s.expSum)}</td>
                        <td><strong>${Num.money(s.net)}</strong></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="2">جمع کل دوره</td>
                    <td>${Num.money(sumRec)}</td>
                    <td>${Num.money(sumExp)}</td>
                    <td>${Num.money(sumRec - sumExp)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `;
          UI.printCurrentPage(`گزارش گردش مالی ماهانه ساختمان (${UI.esc(b?.name || '')})`, tableHtml);
        },

        buildings() {
          const root = document.getElementById('mainContent');
          const list = DB.state.buildings;

          root.innerHTML = UI.pageShell(
            'مدیریت ساختمان‌ها و مجتمع‌ها',
            'تعریف ساختمان‌های مستقل مسکونی، اداری و تجاری با دوره مالی و حسابداری کاملاً مجزا',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters"><input type="text" id="buildingSearch" class="form-control" style="width:360px;max-width:100%;" placeholder="جستجو نام، کد، نوع یا نشانی ساختمان..." oninput="Pages._filterBuildingDefinitions(this.value)" /></div>
                <div>تعداد کل ساختمان‌های ثبت‌شده: <strong>${Num.format(list.length)}</strong></div>
                <button type="button" class="btn btn-teal" onclick="Modals.buildingForm()">+ افزودن ساختمان جدید</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>نام ساختمان</th>
                      <th>نوع</th>
                      <th>طبقات / واحدها</th>
                      <th>شروع دوره مالی</th>
                      <th>وضعیت</th>
                      <th class="no-print" style="text-align:right;">عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list.length === 0
                      ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">هنوز ساختمانی تعریف نشده است.</td></tr>`
                      : list.map((b, idx) => {
                          const isActive = DB.state.settings.activeBuildingId === b.id;
                          const isInactive = b.archived || b.active === false;
                          return `
                            <tr data-building-search="${UI.esc(`${b.recordCode || ''} ${b.name || ''} ${b.type || ''} ${b.address || ''}`)}">
                              <td>${Num.format(idx + 1)}</td>
                              <td><span class="rec-code-badge">${UI.esc(b.recordCode || '-')}</span></td>
                              <td><strong>${UI.esc(b.name)}</strong><div style="font-size:11.5px;color:var(--text-muted);">${UI.esc(b.address || '')}</div></td>
                              <td>${UI.esc(b.type)}</td>
                              <td>${Num.format(b.floors)} طبقه / ${Num.format(b.totalUnits)} واحد</td>
                              <td>${Num.formatText(b.startDate || '-')}</td>
                              <td>
                                ${isActive ? `<span class="badge-pill badge-info">ساختمان فعال</span>` : ''}
                                ${isInactive ? `<span class="badge-pill badge-neutral">غیرفعال / آرشیو</span>` : (!isActive ? `<span class="badge-pill badge-success">فعال</span>` : '')}
                              </td>
                              <td class="no-print" style="text-align:left;direction:ltr;">
                                <div style="display:inline-flex;gap:4px;flex-wrap:nowrap;direction:rtl;justify-content:flex-end;">
                                  <button type="button" class="btn btn-teal btn-sm" style="min-width:96px;" onclick="Actions.selectBuilding('${b.id}')">انتخاب فعال</button>
                                  <button type="button" class="btn btn-yellow btn-sm" style="min-width:58px;" onclick="Modals.buildingForm('${b.id}')">ویرایش</button>
                                  <button type="button" class="btn btn-outline btn-sm" style="min-width:96px;" onclick="Actions.toggleArchiveBuilding('${b.id}')">${isInactive ? 'فعال‌سازی مجدد' : 'غیرفعال / آرشیو'}</button>
                                  <button type="button" class="btn btn-danger btn-sm" style="min-width:52px;" onclick="Actions.deleteBuildingSafe('${b.id}')">حذف</button>
                                </div>
                              </td>
                            </tr>
                          `;
                        }).join('')
                    }
                  </tbody>
                </table>
              </div>
            `
          );
          this._filterBuildingDefinitions = value => {
            const q = Num.normalizeSearch(value || '');
            document.querySelectorAll('#mainContent [data-building-search]').forEach(row => row.style.display = !q || Num.normalizeSearch(row.getAttribute('data-building-search') || '').includes(q) ? '' : 'none');
          };
        },

        units() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('unitSearch')?.value || '');
            const stFilter = document.getElementById('unitStatusFilter')?.value || 'all';
            const units = DB.forBuilding('units').filter(u => {
              const owner = DB.state.persons.find(p => p.id === u.ownerId);
              const tenant = DB.state.persons.find(p => p.id === u.tenantId);
              const ledger = FinanceEngine.getUnitLedger(u.id);
              const hay = Num.normalizeSearch(`${u.recordCode || ''} ${u.unitNumber} ${owner?.fullName || ''} ${tenant?.fullName || ''}`);
              if (q && !hay.includes(q)) return false;
              if (stFilter === 'debtor' && ledger.balance <= 0) return false;
              if (stFilter === 'creditor' && ledger.balance >= 0) return false;
              if (stFilter === 'settled' && ledger.balance !== 0) return false;
              return true;
            });

            document.getElementById('unitsTbody').innerHTML = units.length === 0
              ? `<tr><td colspan="12" style="text-align:center;padding:24px;color:var(--text-muted);">واحدی مطابق فیلتر یافت نشد.</td></tr>`
              : units.map((u, idx) => {
                  const owner = DB.state.persons.find(p => p.id === u.ownerId);
                  const tenant = DB.state.persons.find(p => p.id === u.tenantId);
                  const ledger = FinanceEngine.getUnitLedger(u.id);
                  const isActive = u.active !== false;
                  let balHtml = `<span class="amt-settled-green">تسویه</span>`;
                  if (ledger.balance > 0) balHtml = `<span class="amt-debtor-black">${Num.money(ledger.balance)} (بدهکار)</span>`;
                  else if (ledger.balance < 0) balHtml = `<span class="amt-creditor-red">${Num.money(ledger.balance)} (بستانکار)</span>`;

                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(u.recordCode || '-')}</span></td>
                      <td><strong>واحد ${Num.formatText(u.unitNumber)}</strong></td>
                      <td>طبقه ${Num.format(u.floor)}</td>
                      <td>${Num.format(u.area)} متر</td>
                      <td>${Num.format(u.residentsCount || 0)} نفر</td>
                      <td>${Num.format(u.parkingCount || 0)} پارکینگ</td>
                      <td>${UI.esc(owner?.fullName || '-')}</td>
                      <td>${tenant ? UI.esc(tenant.fullName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                      <td><span class="badge-pill ${isActive ? 'badge-success' : 'badge-neutral'}">${isActive ? 'فعال' : 'غیرفعال'}</span></td>
                      <td>${balHtml}</td>
                      <td class="no-print">
                        <div style="display:flex;gap:4px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-yellow btn-sm" onclick="Modals.unitForm('${u.id}')">ویرایش</button>
                          <button type="button" class="btn btn-outline btn-sm" onclick="Actions.toggleActiveStatus('units','${u.id}','واحد')">${isActive ? 'غیرفعال' : 'فعال'}</button>
                          <button type="button" class="btn btn-danger btn-sm" onclick="Actions.deleteUnitSafe('${u.id}')">حذف</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            `مدیریت واحدهای ساختمان (${b.name})`,
            'تعریف واحدها، متراژ، تعداد ساکنان، تعداد پارکینگ و مانده حساب',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters">
                  <input type="text" id="unitSearch" class="form-control" style="width:360px;max-width:100%;" placeholder="جستجو شماره واحد، کد یا نام..." oninput="Pages._unitsRender()" />
                  <select id="unitStatusFilter" class="form-control" style="max-width:170px;" onchange="Pages._unitsRender()">
                    <option value="all">همه وضعیت‌های حساب</option>
                    <option value="debtor">بدهکار</option>
                    <option value="creditor">بستانکار</option>
                    <option value="settled">تسویه</option>
                  </select>
                </div>
                <button type="button" class="btn btn-teal" onclick="Modals.unitForm()">+ افزودن واحد جدید</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>شماره واحد</th>
                      <th>طبقه</th>
                      <th>متراژ</th>
                      <th>ساکنان</th>
                      <th>پارکینگ</th>
                      <th>مالک</th>
                      <th>مستأجر</th>
                      <th>وضعیت</th>
                      <th>مانده حساب</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="unitsTbody"></tbody>
                </table>
              </div>
            `
          );
          this._unitsRender = renderTable;
          renderTable();
        },

        persons() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('prsSearch')?.value || '');
            const list = DB.forBuilding('persons').filter(p => {
              const hay = Num.normalizeSearch(`${p.recordCode || ''} ${p.fullName} ${p.mobile || ''} ${p.role}`);
              return !q || hay.includes(q);
            });

            document.getElementById('prsTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">شخصی ثبت نشده است.</td></tr>`
              : list.map((p, idx) => {
                  const u = DB.state.units.find(x => x.id === p.unitId);
                  const isActive = p.active !== false;
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(p.recordCode || '-')}</span></td>
                      <td><strong>${UI.esc(p.fullName)}</strong></td>
                      <td><span class="badge-pill ${p.role === 'مالک' ? 'badge-info' : 'badge-warning'}">${UI.esc(p.role)}</span></td>
                      <td>${u ? `واحد ${Num.formatText(u.unitNumber)}` : '-'}</td>
                      <td>${Num.formatText(p.mobile || '-')}</td>
                      <td><span class="badge-pill ${isActive ? 'badge-success' : 'badge-neutral'}">${isActive ? 'فعال' : 'غیرفعال'}</span></td>
                      <td class="no-print">
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-yellow btn-sm" onclick="Modals.personForm('${p.id}')">ویرایش</button>
                          <button type="button" class="btn btn-outline btn-sm" onclick="Actions.toggleActiveStatus('persons','${p.id}','شخص')">${isActive ? 'غیرفعال' : 'فعال'}</button>
                          <button type="button" class="btn btn-danger btn-sm" onclick="Actions.deletePersonSafe('${p.id}')">حذف</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            `مالکین و مستأجرها (${b.name})`,
            'مدیریت اطلاعات تماس، تعداد ساکنان و انتساب مالک و مستأجر به واحدها',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters">
                  <input type="text" id="prsSearch" class="form-control" style="max-width:260px;" placeholder="جستجو نام، کد رکورد یا موبایل..." oninput="Pages._prsRender()" />
                </div>
                <button type="button" class="btn btn-teal" onclick="Modals.personForm()">+ افزودن مالک / مستأجر</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>نام و نام خانوادگی</th>
                      <th>نقش</th>
                      <th>واحد مرتبط</th>
                      <th>شماره تماس</th>
                      <th>وضعیت</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="prsTbody"></tbody>
                </table>
              </div>
            `
          );
          this._prsRender = renderTable;
          renderTable();
        },

        contractors() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');
          const isReportView = UI.currentPage === 'rep_contractors';

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('conSearch')?.value || '');
            const status = document.getElementById('conStatusFilter')?.value || 'all';
            const list = DB.state.contractors.filter(c => {
              const ledger = FinanceEngine.getContractorLedger(c.id, b.id);
              if (status === 'debtor' && ledger.balance >= 0) return false;
              if (status === 'creditor' && ledger.balance <= 0) return false;
              if (status === 'settled' && ledger.balance !== 0) return false;
              const balanceDisplay = Num.fromBaseRial(Math.abs(Number(ledger.balance || 0)));
              const balanceSearch = `${balanceDisplay} ${Num.format(balanceDisplay)} ${Num.toLatin(Num.format(balanceDisplay)).replace(/,/g, '')}`;
              const hay = Num.normalizeSearch(`${c.recordCode || ''} ${c.name} ${c.activity || ''} ${c.mobile || ''} ${balanceSearch}`);
              return !q || hay.includes(q);
            });

            document.getElementById('conTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">پیمانکار یا فروشنده‌ای ثبت نشده است.</td></tr>`
              : list.map((c, idx) => {
                  const ledger = FinanceEngine.getContractorLedger(c.id, b.id);
                  const isActive = c.active !== false;
                  let balHtml = `<strong style="color:var(--success);font-weight:900;">تسویه</strong>`;
                  if (ledger.balance > 0) balHtml = `<strong style="color:var(--danger);font-weight:900;">${Num.money(ledger.balance)} (بستانکار)</strong>`;
                  else if (ledger.balance < 0) balHtml = `<strong style="color:var(--text);font-weight:900;">${Num.money(ledger.balance)} (بدهکار)</strong>`;

                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(c.recordCode || '-')}</span></td>
                      <td><strong>${UI.esc(c.name)}</strong></td>
                      <td>${UI.esc(c.activity || '-')}</td>
                      <td>${Num.formatText(c.mobile || '-')}</td>
                      <td><span class="badge-pill ${isActive ? 'badge-success' : 'badge-neutral'}">${isActive ? 'فعال' : 'غیرفعال'}</span></td>
                      <td>${balHtml}</td>
                      <td class="no-print">
                        <div style="display:flex;gap:4px;flex-wrap:nowrap;align-items:center;white-space:nowrap;">
                          ${isReportView
                            ? `<button type="button" class="btn btn-teal" style="padding:8px 16px;font-size:13px;min-width:112px;" onclick="Modals.contractorLedger('${c.id}')">مشاهده کارتکس مالی</button>`
                            : `<button type="button" class="btn btn-yellow btn-sm" onclick="Modals.contractorForm('${c.id}')">ویرایش</button>
                               <button type="button" class="btn btn-outline btn-sm" onclick="Actions.toggleActiveStatus('contractors','${c.id}','پیمانکار')">${isActive ? 'غیرفعال' : 'فعال'}</button>
                               <button type="button" class="btn btn-danger btn-sm" onclick="Actions.deleteContractorSafe('${c.id}')">حذف</button>`}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            'پیمانکاران و فروشندگان',
            `بانک اطلاعات پیمانکاران خدمات، آسانسور، تأسیسات و فروشندگان (کارتکس مالی مستقل برای ${b.name})`,
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters">
                  <input type="text" id="conSearch" class="form-control" style="width:360px;max-width:100%;" placeholder="جستجو نام، کد، فعالیت، تماس یا مانده حساب..." oninput="Pages._conRender()" />
                  ${!isReportView ? `<select id="conStatusFilter" class="form-control" style="max-width:190px;" onchange="Pages._conRender()"><option value="all">همه وضعیت‌های حساب</option><option value="debtor">بدهکار</option><option value="creditor">بستانکار</option><option value="settled">تسویه</option></select>` : ''}
                </div>
                ${isReportView
                  ? `<button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('کارتکس پیمانکاران و فروشندگان')">🖨️ چاپ / PDF</button>`
                  : `<button type="button" class="btn btn-teal" onclick="Modals.contractorForm()">+ افزودن پیمانکار / فروشنده</button>`}
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>نام پیمانکار / فروشنده</th>
                      <th>نوع فعالیت</th>
                      <th>شماره تماس</th>
                      <th>وضعیت</th>
                      <th>مانده حساب (${UI.esc(b.name)})</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="conTbody"></tbody>
                </table>
              </div>
            `
          );
          this._conRender = renderTable;
          renderTable();
        },

        accounts() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');
          const list = DB.forBuilding('accounts');
          const isReportView = UI.currentPage === 'rep_accounts';

          root.innerHTML = UI.pageShell(
            `حساب‌های بانکی و صندوق (${b.name})`,
            'مدیریت حساب‌های بانکی و صندوق نقدی مستقل ساختمان با نمایش موجودی زنده و کارتکس گردش',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters"><input type="text" id="accountSearch" class="form-control" style="width:360px;max-width:100%;" placeholder="جستجو نام، کد، نوع، بانک یا شماره حساب..." oninput="Pages._filterAccountDefinitions(this.value)" /></div>
                <div></div>
                ${isReportView
                  ? `<button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('حساب‌های بانکی و صندوق')">🖨️ چاپ / PDF</button>`
                  : `<button type="button" class="btn btn-teal" onclick="Modals.accountForm()">+ افزودن حساب / صندوق جدید</button>`}
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>نوع</th>
                      <th>نام حساب / صندوق</th>
                      <th>بانک / شماره حساب</th>
                      <th>وضعیت</th>
                      <th>موجودی فعلی</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list.length === 0
                      ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">حساب بانکی یا صندوقی برای این ساختمان ثبت نشده است.</td></tr>`
                      : list.map((a, idx) => {
                          const ledger = FinanceEngine.getAccountLedger(a.id);
                          const isActive = a.active !== false;
                          return `
                            <tr data-account-search="${UI.esc(`${a.recordCode || ''} ${a.name || ''} ${a.type || ''} ${a.bankName || ''} ${a.accountNo || ''}`)}">
                              <td>${Num.format(idx + 1)}</td>
                              <td><span class="rec-code-badge">${UI.esc(a.recordCode || '-')}</span></td>
                              <td><span class="badge-pill ${a.type === 'cash' ? 'badge-warning' : 'badge-info'}">${a.type === 'cash' ? 'صندوق نقدی' : 'حساب بانکی'}</span></td>
                              <td><strong>${UI.esc(a.name)}</strong></td>
                              <td>${UI.esc(a.bankName || '-')} ${a.accountNo ? `(${Num.formatText(a.accountNo)})` : ''}</td>
                              <td><span class="badge-pill ${isActive ? 'badge-success' : 'badge-neutral'}">${isActive ? 'فعال' : 'غیرفعال'}</span></td>
                              <td>
                                <strong style="color:${ledger.balance < 0 ? 'var(--danger)' : 'var(--text)'};">
                                  ${Num.money(ledger.balance)}
                                </strong>
                              </td>
                              <td class="no-print">
                                <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                                  ${isReportView
                                    ? `<button type="button" class="btn btn-teal" style="padding:8px 16px;font-size:13px;min-width:112px;" onclick="Modals.accountLedger('${a.id}')">مشاهده کارتکس مالی</button>`
                                    : `<button type="button" class="btn btn-yellow btn-sm" onclick="Modals.accountForm('${a.id}')">ویرایش</button>
                                       <button type="button" class="btn btn-danger btn-sm" onclick="Actions.deleteAccountSafe('${a.id}')">حذف</button>`}
                                </div>
                              </td>
                            </tr>
                          `;
                        }).join('')
                    }
                  </tbody>
                </table>
              </div>
            `
          );
          this._filterAccountDefinitions = value => {
            const q = Num.normalizeSearch(value || '');
            document.querySelectorAll('#mainContent [data-account-search]').forEach(row => row.style.display = !q || Num.normalizeSearch(row.getAttribute('data-account-search') || '').includes(q) ? '' : 'none');
          };
        },

        expenseHeads() {
          const root = document.getElementById('mainContent');
          const groups = [...DB.state.expenseGroups].sort((a, b) => Num.toLatin(a.code).localeCompare(Num.toLatin(b.code)));
          const heads = [...DB.state.expenseHeads].sort((a, b) => Num.toLatin(a.code).localeCompare(Num.toLatin(b.code)));
          const selectedGroupId = this._expenseCodingSelectedGroupId || null;

          const getGrpScopeBadge = (g) => {
            const categoryType = g.categoryType === 'non_current' ? 'non_current' : 'current';
            return categoryType === 'non_current'
              ? `<span class="badge-pill badge-warning">هزینه غیرجاری</span>`
              : `<span class="badge-pill badge-neutral">هزینه جاری</span>`;
          };
          const allocationLabel = method => method === 'area' ? 'متراژ' : method === 'residents' ? 'تعداد ساکنان' : method === 'parking' ? 'تعداد پارکینگ' : 'مساوی';

          const searchQuery = String(this._expenseCodingSearchQuery || '').trim();
          const visibleHeads = searchQuery ? heads : (selectedGroupId ? heads.filter(h => h.groupId === selectedGroupId) : heads);
          const selectedGroup = selectedGroupId ? groups.find(g => g.id === selectedGroupId) : null;

          root.innerHTML = UI.pageShell(
            'تعریف گروه‌ها و سرفصل‌های هزینه‌ای',
            'مدیریت کدینگ هزینه‌های ساختمان و ورود گروهی اطلاعات از اکسل',
            `
              <style>
                .expense-coding-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}
                .expense-coding-toolbar{display:grid;grid-template-columns:minmax(220px,1fr) auto;justify-content:space-between;align-items:center;gap:9px;margin:0 0 14px;padding:10px;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:9px;position:relative;z-index:1}.expense-coding-toolbar-actions{display:flex;gap:7px;align-items:center;justify-content:flex-end;flex-wrap:wrap}.expense-coding-toolbar-actions .btn{white-space:nowrap}
                .expense-coding-search{width:100%;min-width:0}
                .expense-coding-search input{width:100%;height:36px;border:1px solid var(--border);border-radius:8px;padding:7px 11px;background:var(--card);color:var(--text);font:inherit;font-size:12px}
                .expense-coding-search input:focus{outline:2px solid rgba(33,184,168,.22);border-color:var(--teal)}
                .expense-coding-card{min-width:0}
                .expense-coding-table{width:100%;min-width:0;table-layout:fixed}
                .expense-coding-table th,.expense-coding-table td{padding:8px 6px;vertical-align:middle}
                .expense-coding-table .ec-title{min-width:0;white-space:normal;line-height:1.55;overflow-wrap:anywhere;word-break:normal}
                .expense-coding-group-title{display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.55}
                .expense-coding-table .ec-actions{width:72px}
                .expense-coding-actions{display:flex;gap:4px;justify-content:flex-start;align-items:center;flex-wrap:wrap}
                .expense-coding-actions .btn{padding:5px 7px;white-space:nowrap;font-size:11px}
                .expense-coding-row{cursor:pointer;transition:background .15s}
                .expense-coding-row:hover{background:var(--bg-subtle)}
                .expense-coding-row.is-selected{background:rgba(33,184,168,.11);box-shadow:inset -3px 0 0 var(--teal)}
                .expense-coding-filter{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap}
                .expense-coding-filter-note{font-size:11px;color:var(--text-muted)}
                .expense-coding-head-title{min-width:0;line-height:1.45;overflow-wrap:break-word}
                .expense-coding-head-title strong{display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.55}
                .expense-coding-row.is-search-hidden,.expense-coding-head-row.is-search-hidden{display:none!important}
                @media(max-width:700px){.expense-coding-toolbar{grid-template-columns:1fr}.expense-coding-toolbar .no-print{justify-self:start}.expense-coding-toolbar-actions{justify-content:flex-start}}
                @media(max-width:1100px){.expense-coding-grid{grid-template-columns:1fr}}
                @media(max-width:620px){.expense-coding-table{min-width:620px}.expense-coding-card .table-wrap{overflow-x:auto}}
              </style>
              <div class="expense-coding-toolbar no-print">
                <div class="expense-coding-search">
                  <input id="expenseCodingSearch" type="text" value="${UI.esc(searchQuery)}" placeholder="جستجو در کد گروه، عنوان گروه، کد و عنوان سرفصل..." oninput="Pages._filterExpenseCodingSearch(this.value)" />
                </div>
                <div class="expense-coding-toolbar-actions no-print">
                  <button type="button" class="btn btn-primary btn-sm" onclick="Pages._printExpenseCodingTree()">چاپ فهرست کامل کدینگ</button>
                  <button type="button" class="btn btn-teal btn-sm" onclick="Modals.expenseCodingBulkImport()">ورود اطلاعات کدینگ با اکسل</button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="Actions.confirmResetExpenseCoding()">بازگشت به کدینگ استاندارد مدیرا</button>
                </div>
              </div>
              <div class="expense-coding-grid">
                <div class="card expense-coding-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
                    <h3 style="font-size:15px;font-weight:800;margin:0;">۱. گروه‌های هزینه</h3>
                    <button type="button" class="btn btn-teal btn-sm" onclick="Modals.expenseGroupForm()">+ گروه جدید</button>
                  </div>
                  <div class="table-wrap">
                    <table class="expense-coding-table">
                      <thead>
                        <tr>
                          <th style="width:36px;">ردیف</th>
                          <th style="width:52px;">کد گروه</th>
                          <th class="ec-title">عنوان گروه</th>
                          <th style="width:92px;">دسته‌بندی</th>
                          <th style="width:58px;">وضعیت</th>
                          <th class="no-print ec-actions">عملیات</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${groups.map((g, idx) => {
                          const subCount = heads.filter(h => h.groupId === g.id).length;
                          const isActive = g.active !== false;
                          const isSelected = selectedGroupId === g.id;
                          return `
                            <tr class="expense-coding-row ${isSelected ? 'is-selected' : ''}" data-search="${UI.esc(`${g.code} ${g.title} ${heads.filter(h => h.groupId === g.id).map(h => `${h.code} ${h.title}`).join(' ')}`)}" onclick="Pages._selectExpenseCodingGroup('${g.id}')" title="نمایش سرفصل‌های این گروه">
                              <td>${Num.format(idx + 1)}</td>
                              <td><strong>${Num.formatText(g.code)}</strong></td>
                              <td class="ec-title"><strong class="expense-coding-group-title">${UI.esc(g.title)}</strong><div style="font-size:11px;color:var(--text-muted);">${Num.format(subCount)} سرفصل</div></td>
                              <td>${getGrpScopeBadge(g)}</td>
                              <td><span class="badge-pill ${isActive ? 'badge-success' : 'badge-neutral'}">${isActive ? 'فعال' : 'غیرفعال'}</span></td>
                              <td class="no-print">
                                <div class="expense-coding-actions" onclick="event.stopPropagation()">
                                  <button type="button" class="btn btn-teal btn-sm" onclick="Modals.expenseGroupDetail('${g.id}')">مشاهده</button>
                                </div>
                              </td>
                            </tr>
                          `;
                        }).join('')}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div class="card expense-coding-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
                    <h3 style="font-size:15px;font-weight:800;margin:0;">۲. سرفصل‌های هزینه</h3>
                    <button type="button" class="btn btn-teal btn-sm" onclick="Modals.expenseHeadForm(null, '${selectedGroupId || ''}')">+ سرفصل جدید</button>
                  </div>
                  <div class="expense-coding-filter">
                    <span class="expense-coding-filter-note">${selectedGroup ? `گروه انتخاب‌شده: <strong>${Num.formatText(selectedGroup.code)} - ${UI.esc(selectedGroup.title)}</strong>` : 'نمایش همه سرفصل‌های هزینه'}</span>
                    ${selectedGroup ? `<button type="button" class="btn btn-outline btn-sm" onclick="Pages._selectExpenseCodingGroup(null)">نمایش همه</button>` : ''}
                  </div>
                  <div class="table-wrap">
                    <table class="expense-coding-table">
                      <thead>
                        <tr>
                          <th style="width:36px;">ردیف</th>
                          <th style="width:78px;">کد سرفصل</th>
                          <th style="width:96px;">گروه هزینه</th>
                          <th class="ec-title">عنوان سرفصل</th>
                          <th style="width:58px;">وضعیت</th>
                          <th class="no-print ec-actions">عملیات</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${visibleHeads.length ? visibleHeads.map((h, idx) => {
                          const grp = groups.find(g => g.id === h.groupId);
                          const isActive = h.active !== false;
                          return `
                            <tr class="expense-coding-head-row" data-search="${UI.esc(`${h.code} ${h.title} ${grp?.code || ''} ${grp?.title || ''}`)}">
                              <td>${Num.format(idx + 1)}</td>
                              <td><strong>${Num.formatText(h.code)}</strong></td>
                              <td>${UI.esc(grp ? grp.title : '-')}</td>
                              <td class="ec-title"><div class="expense-coding-head-title"><strong>${UI.esc(h.title)}</strong></div></td>
                              <td><span class="badge-pill ${isActive ? 'badge-success' : 'badge-neutral'}">${isActive ? 'فعال' : 'غیرفعال'}</span></td>
                              <td class="no-print">
                                <div class="expense-coding-actions">
                                  <button type="button" class="btn btn-teal btn-sm" onclick="Modals.expenseHeadDetail('${h.id}')">مشاهده</button>
                                </div>
                              </td>
                            </tr>
                          `;
                        }).join('') : `<tr><td colspan="6" style="text-align:center;padding:22px;color:var(--text-muted);">برای این گروه سرفصلی ثبت نشده است.</td></tr>`}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            `
          );
        },

        _previewExpenseCodingBulk(kind) {
          const isGroup = kind === 'groups';
          const input = document.getElementById(isGroup ? 'ecBulkGroups' : 'ecBulkHeads');
          const target = document.getElementById(isGroup ? 'ecBulkGroupsPreview' : 'ecBulkHeadsPreview');
          if (!input || !target) return;
          const rows = String(input.value || '').split(/\r?\n/).filter(line => line.trim()).slice(0, 8).map(line => line.split('\t'));
          if (!rows.length) { target.innerHTML = ''; return; }
          target.innerHTML = `<table><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${UI.esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        },

        _selectExpenseCodingGroup(groupId) {
          this._expenseCodingSelectedGroupId = groupId || null;
          this._expenseCodingSearchQuery = '';
          this.expenseHeads();

          // بعد از بازسازی DOM، خودِ ابتدای محتوای صفحه را به بالای viewport بیاور.
          // scrollIntoView برخلاف scrollTo روی window، اسکرول‌پذیرترین والد واقعی
          // عنصر را نیز پیدا می‌کند؛ بنابراین در حالت وجود اسکرول داخلی هم عمل می‌کند.
          const scrollExpenseCodingToTop = () => {
            const root = document.getElementById('mainContent');
            const pageHeader = root?.querySelector('.page-header-bar') || root;
            if (pageHeader) {
              pageHeader.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' });
            }
            window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
            document.documentElement.scrollTop = 0;
            if (document.body) document.body.scrollTop = 0;
          };

          // دو فریم برای اطمینان از پایان رندر مجدد جدول و محاسبه موقعیت آن.
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => requestAnimationFrame(scrollExpenseCodingToTop));
          } else {
            scrollExpenseCodingToTop();
          }
        },

        _filterExpenseCodingSearch(value) {
          this._expenseCodingSearchQuery = String(value || '');
          const input = document.getElementById('expenseCodingSearch');
          const cursor = input ? input.selectionStart : this._expenseCodingSearchQuery.length;
          this.expenseHeads();
          const refreshedInput = document.getElementById('expenseCodingSearch');
          if (refreshedInput) {
            refreshedInput.focus();
            refreshedInput.setSelectionRange(cursor, cursor);
          }
          const query = Num.toLatin(this._expenseCodingSearchQuery.trim()).toLocaleLowerCase('fa-IR').replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک');
          const root = document.getElementById('mainContent');
          if (!root) return;
          root.querySelectorAll('[data-search]').forEach(row => {
            const haystack = Num.toLatin(String(row.getAttribute('data-search') || '')).toLocaleLowerCase('fa-IR').replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک');
            row.classList.toggle('is-search-hidden', !!query && !haystack.includes(query));
          });
        },

        _printExpenseCodingTree() {
          const groups = [...DB.state.expenseGroups].sort((a, b) => Num.toLatin(a.code).localeCompare(Num.toLatin(b.code)));
          const heads = [...DB.state.expenseHeads].sort((a, b) => Num.toLatin(a.code).localeCompare(Num.toLatin(b.code)));
          const allocationLabel = method => method === 'area' ? 'بر اساس متراژ' : method === 'residents' ? 'بر اساس تعداد ساکنان' : method === 'parking' ? 'بر اساس تعداد پارکینگ' : 'مساوی بین واحدها';
          const responsibleLabel = type => type === 'owner' ? 'مالک' : 'ساکن واحد';
          const html = `
            <style>
              .coding-print-group{margin:0 0 13px;border:1px solid #CBD5E1;border-radius:7px;overflow:hidden;break-inside:avoid;page-break-inside:avoid}
              .coding-print-group-title{font-weight:800;font-size:12px;background:#EEF2F7;padding:8px 10px;display:flex;justify-content:space-between;gap:12px}
              .coding-print-table{width:100%;border-collapse:collapse;font-size:10px;table-layout:fixed}
              .coding-print-table th,.coding-print-table td{border:1px solid #D8E0EA;padding:5px 6px;text-align:right;vertical-align:middle}
              .coding-print-table th{background:#F7F9FC;font-weight:800}
              .coding-print-table .code{width:82px;text-align:center;direction:ltr}
              .coding-print-table .status{width:62px;text-align:center}
              .coding-print-table .method{width:105px}
              .coding-print-table .responsible{width:90px}
              .coding-print-table tr.inactive-row td{background:#E5E7EB!important;color:#64748B!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
              .coding-print-table tr.inactive-row td:first-child{border-right:3px solid #94A3B8}
              .coding-print-legend{font-size:10px;color:#64748B;margin:0 0 9px}
              @media print{.coding-print-group{break-inside:auto;page-break-inside:auto}.coding-print-table thead{display:table-header-group}.coding-print-table tr{break-inside:avoid;page-break-inside:avoid}}
            </style>
            <div class="coding-print-legend">فهرست کامل کدینگ شامل گروه‌ها و سرفصل‌های فعال و غیرفعال است. ردیف‌های خاکستری نشان‌دهنده موارد غیرفعال هستند.</div>
            ${groups.map(g => {
              const subHeads = heads.filter(h => h.groupId === g.id);
              const groupActive = g.active !== false;
              return `
                <section class="coding-print-group">
                  <div class="coding-print-group-title" style="${groupActive ? '' : 'background:#D1D5DB;color:#475569;'}">
                    <span>گروه ${Num.formatText(g.code)} — ${UI.esc(g.title)}</span>
                    <span>${groupActive ? 'فعال' : 'غیرفعال'} | ${g.categoryType === 'non_current' ? 'غیرجاری / سرمایه‌ای' : 'جاری'}</span>
                  </div>
                  <table class="coding-print-table">
                    <thead><tr><th style="width:36px;text-align:center;">ردیف</th><th class="code">کد سرفصل</th><th>عنوان سرفصل هزینه</th><th class="status">وضعیت</th><th class="responsible">مسئول پرداخت</th><th class="method">روش تسهیم پیش‌فرض</th></tr></thead>
                    <tbody>
                      ${subHeads.length ? subHeads.map((h,i) => {
                        const active = groupActive && h.active !== false;
                        return `<tr class="${active ? '' : 'inactive-row'}"><td style="text-align:center;">${Num.format(i+1)}</td><td class="code"><strong>${Num.formatText(h.code)}</strong></td><td>${UI.esc(h.title)}</td><td class="status">${active ? 'فعال' : 'غیرفعال'}</td><td class="responsible">${responsibleLabel(h.defaultResponsibleType || 'resident')}</td><td class="method">${allocationLabel(h.defaultAllocationMethod || 'equal')}</td></tr>`;
                      }).join('') : `<tr><td colspan="6" style="text-align:center;color:#75869C;">بدون سرفصل</td></tr>`}
                    </tbody>
                  </table>
                </section>
              `;
            }).join('')}
          `;
          UI.printCurrentPage('فهرست کامل کدینگ گروه‌ها و سرفصل‌های هزینه مدیرا', html);
        },

        chargeIssueManual() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');
          const activeUnits = DB.forBuilding('units').filter(u => u.active !== false);
          const manualCharges = DB.forBuilding('charges')
            .map((c, origIdx) => ({ c, origIdx }))
            .filter(({ c }) => c.issuanceType !== 'automatic' && !c.isAutomatic && !String(c.chargeType || '').includes('خودکار'))
            .sort((a, z) => {
              const cmp = Jalali.compare(z.c.issueDate, a.c.issueDate);
              return cmp !== 0 ? cmp : z.origIdx - a.origIdx;
            })
            .map(x => x.c);

          root.innerHTML = UI.pageShell(
            `صدور دستی شارژ (${b.name})`,
            'صدور شارژ دستی برای واحدهای ساختمان، مشاهده پیش‌نمایش و پیگیری سوابق صدور دستی',
            `
              <div class="dash-two-col">
                <div class="card">
                  <h3 style="font-size:15px;font-weight:800;margin-bottom:12px;">فرم صدور دستی شارژ</h3>
                  <div class="form-grid">
                    <div class="form-group">
                      <label>نوع شارژ *</label>
                      <select id="chgType" class="form-control" onchange="Pages._syncManualChargeTitle()">
                        <option value="current">شارژ جاری</option>
                        <option value="non_current">شارژ غیرجاری/سرمایه‌ای</option>
                      </select>
                    </div>
                    <div class="form-group">
                      <label>عنوان دوره شارژ *</label>
                      <input type="text" id="chgTitle" class="form-control" value="شارژ جاری ساختمان" />
                    </div>
                    <div class="form-group">
                      <label>تاریخ صدور *</label>
                      ${Jalali.renderField('chgIssueDate', Jalali.todayStr(), true)}
                    </div>
                    <div class="form-group">
                      <label>مهلت پرداخت (روز پس از صدور)</label>
                      <input type="text" id="chgGraceDays" class="form-control" value="${Num.format(5)}" oninput="Pages._syncManualChargeDue()" />
                    </div>
                    <div class="form-group">
                      <label>تاریخ سررسید *</label>
                      ${Jalali.renderField('chgDueDate', Jalali.addDays(Jalali.todayStr(), 5), true)}
                    </div>
                    <div class="form-group">
                      <label>روش تقسیم شارژ</label>
                      <select id="chgMethod" class="form-control" onchange="Pages._updateChargePreview()">
                        <option value="equal">مساوی بین واحدها</option>
                        <option value="area">بر اساس متراژ واحد</option>
                        <option value="residents">بر اساس تعداد ساکنان</option>
                        <option value="parking">بر اساس تعداد پارکینگ</option>
                      </select>
                    </div>
                    <div class="form-group" style="grid-column:1 / -1;">
                      <label>مبلغ کل شارژ دوره *</label>
                      ${Num.renderMoneyInput('chgTotalAmt', 0, true)}
                    </div>
                  </div>
                  <div style="margin-top:14px;">
                    <button type="button" class="btn btn-teal" onclick="Actions.issueChargesBatch()">ثبت و صدور نهایی شارژ بر اساس روش انتخابی</button>
                  </div>
                </div>
                <div class="card">
                  <h3 style="font-size:15px;font-weight:800;margin-bottom:12px;">پیش‌نمایش صدور شارژ</h3>
                  <div id="chgPreviewBox"></div>
                </div>
              </div>
              <div class="card" style="margin-top:14px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                  <h3 style="font-size:15px;font-weight:800;">سوابق صدور دستی شارژ (${b.name})</h3>
                  <span class="badge-pill badge-info">تعداد شارژهای دستی: ${Num.format(manualCharges.length)}</span>
                </div>
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>ردیف</th><th>شماره سند</th><th>تاریخ صدور</th><th>سررسید</th><th>واحد</th><th>نوع شارژ</th><th>عنوان شارژ</th><th>مبلغ شارژ</th><th class="no-print">عملیات</th></tr></thead>
                    <tbody>
                      ${manualCharges.length ? manualCharges.map((c, idx) => {
                        const u = DB.state.units.find(x => x.id === c.unitId);
                        return `<tr><td>${Num.format(idx + 1)}</td><td><span class="rec-code-badge">${UI.esc(c.recordCode || '-')}</span></td><td>${Num.formatText(c.issueDate)}</td><td>${Num.formatText(c.dueDate || '-')}</td><td><strong>واحد ${Num.formatText(u?.unitNumber || '-')}</strong></td><td>${UI.esc(c.chargeType || 'شارژ ماهانه')}</td><td>${UI.esc(c.title || '-')}</td><td><strong>${Num.money(c.amount)}</strong></td><td class="no-print"><button type="button" class="btn btn-teal btn-sm" onclick="Modals.chargeDetail('${c.id}')">مشاهده</button></td></tr>`;
                      }).join('') : `<tr><td colspan="9" style="text-align:center;padding:22px;color:var(--text-muted);">هنوز شارژ دستی برای این ساختمان صادر نشده است.</td></tr>`}
                    </tbody>
                  </table>
                </div>
              </div>
            `
          );

          const amtInp = document.getElementById('chgTotalAmt');
          if (amtInp) {
            Num.bindLiveFormat(amtInp);
            amtInp.addEventListener('input', () => this._updateChargePreview());
          }
          const issEl = document.getElementById('chgIssueDate');
          if (issEl) issEl.addEventListener('change', () => this._syncManualChargeDue());
          this._updateChargePreview();
        },

        chargeIssueAutomatic() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');
          const patterns = DB.forBuilding('autoChargePatterns');
          const issueLogs = (DB.state.autoChargeIssueLogs || [])
            .map((lg, origIdx) => ({ lg, origIdx }))
            .filter(x => x.lg.buildingId === b.id)
            .sort((a, z) => {
              const cmp = Jalali.compare(z.lg.issuedDate || '', a.lg.issuedDate || '');
              return cmp !== 0 ? cmp : z.origIdx - a.origIdx;
            })
            .map(x => x.lg);

          root.innerHTML = UI.pageShell(
            `صدور خودکار شارژ (${b.name})`,
            'تعریف و مدیریت الگوهای صدور خودکار شارژ و مشاهده مستقل سوابق شارژهای صادرشده از طریق الگوها',
            `
              <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
                  <h3 style="font-size:15px;font-weight:800;">الگوی صدور خودکار شارژ</h3>
                  <button type="button" class="btn btn-teal" onclick="Modals.autoChargeForm()">+ تعریف الگوی جدید</button>
                </div>
                <p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">الگوها به‌صورت دوره‌ای شارژ را محاسبه می‌کنند؛ صدور هر دوره پس از پیش‌نمایش و تأیید کاربر انجام می‌شود.</p>
                ${patterns.length === 0
                  ? `<p style="color:var(--text-muted);padding:16px;background:var(--bg-subtle);border-radius:8px;">هنوز الگوی صدور خودکاری برای این ساختمان تعریف نشده است.</p>`
                  : `<div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));">${patterns.map(pt => `
                      <div style="border:1px solid var(--border-color);border-radius:10px;padding:12px;background:var(--bg-subtle);">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                          <div><span class="rec-code-badge" style="margin-left:6px;">${UI.esc(pt.recordCode || '-')}</span><strong>${UI.esc(pt.title)}</strong></div>
                          <span class="badge-pill ${pt.active ? 'badge-success' : 'badge-neutral'}">${pt.active ? 'فعال' : 'غیرفعال'}</span>
                        </div>
                        <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;line-height:2;">
                          نوع شارژ: <strong>${(pt.chargeNature || pt.categoryType)==='non_current'?'غیرجاری/سرمایه‌ای':'جاری'}</strong><br>
                          تناوب: <strong>${UI.esc(pt.frequency)}</strong><br>
                          مبلغ کل: <strong>${Num.money(pt.totalAmount)}</strong><br>
                          شروع: <strong>${Num.formatText(pt.startDate)}</strong> | مهلت: <strong>${Num.format(pt.graceDays || 5)} روز</strong>
                        </div>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-teal btn-sm" onclick="Actions.initiateAutoPatternIssue('${pt.id}')">صدور دوره اکنون</button>
                          <button type="button" class="btn btn-yellow btn-sm" onclick="Modals.autoChargeForm('${pt.id}')">ویرایش</button>
                          <button type="button" class="btn btn-outline btn-sm" onclick="Actions.toggleAutoPattern('${pt.id}')">${pt.active ? 'توقف الگو' : 'فعال‌سازی'}</button>
                          <button type="button" class="btn btn-danger btn-sm" onclick="Actions.confirmDeleteRecord('autoChargePatterns','${pt.id}')">حذف</button>
                        </div>
                      </div>
                    `).join('')}</div>`
                }
              </div>
              <div class="card" style="margin-top:14px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                  <h3 style="font-size:15px;font-weight:800;">سوابق صدور خودکار شارژ (${b.name})</h3>
                  <span class="badge-pill badge-info">تعداد عملیات ثبت‌شده: ${Num.format(issueLogs.length)}</span>
                </div>
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>ردیف</th><th>عنوان الگوی شارژ</th><th>دوره (ماه و سال)</th><th>تاریخ و زمان صدور</th><th>نوبت صدور</th><th>تعداد واحد / مبلغ کل</th><th>وضعیت عملیات</th></tr></thead>
                    <tbody>
                      ${issueLogs.length === 0
                        ? `<tr><td colspan="7" style="text-align:center;padding:18px;color:var(--text-muted);">هنوز سابقه صدور خودکاری برای این ساختمان ثبت نشده است.</td></tr>`
                        : issueLogs.map((lg, idx) => `
                          <tr>
                            <td>${Num.format(idx + 1)}</td>
                            <td><strong>${UI.esc(lg.patternTitle)}</strong> <span class="rec-code-badge">${UI.esc(lg.patternCode || '-')}</span></td>
                            <td><strong>${UI.esc(lg.periodLabel)}</strong></td>
                            <td>${Num.formatText(lg.issuedDate)} — ${Num.formatText(lg.issuedTime)}</td>
                            <td><span class="badge-pill ${lg.isReissue ? 'badge-warning' : 'badge-info'}">${lg.isReissue ? `صدور مجدد (نوبت ${Num.format(lg.attemptNumber || 2)})` : 'صدور اولیه'}</span></td>
                            <td>${Num.format(lg.unitsCount)} واحد / <strong>${Num.money(lg.totalAmount)}</strong></td>
                            <td><span class="badge-pill badge-success">${UI.esc(lg.status || 'موفق')}</span></td>
                          </tr>
                        `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            `
          );
        },

        // سازگاری با مسیرهای قدیمی و لینک‌های داخلی نسخه‌های قبلی
        chargeIssue() { this.chargeIssueManual(); },

        _syncManualChargeTitle() {
          const type = document.getElementById('chgType')?.value || 'current';
          const title = document.getElementById('chgTitle');
          if (title) title.value = type === 'non_current' ? 'شارژ غیرجاری/سرمایه‌ای ساختمان' : 'شارژ جاری ساختمان';
        },

        _syncManualChargeDue() {
          const iss = document.getElementById('chgIssueDate')?.value || Jalali.todayStr();
          const grace = Math.max(0, Math.round(Num.parseAmount(document.getElementById('chgGraceDays')?.value || 5)));
          const dueEl = document.getElementById('chgDueDate');
          if (dueEl) dueEl.value = Jalali.addDays(iss, grace);
        },

        _updateChargePreview() {
          const box = document.getElementById('chgPreviewBox');
          if (!box) return;
          const activeUnits = DB.forBuilding('units').filter(u => u.active !== false);
          const method = document.getElementById('chgMethod')?.value || 'equal';
          const totalRial = Num.toBaseRial(document.getElementById('chgTotalAmt')?.value || 0);

          if (activeUnits.length === 0 || totalRial <= 0) {
            box.innerHTML = '';
            return;
          }
          const dist = Actions.calculateDistribution(activeUnits, method, totalRial);
          if (!dist.length) { box.innerHTML = '<div class="alert alert-warning">برای تسهیم بر اساس پارکینگ، ابتدا تعداد پارکینگ واحدها را در بخش تعاریف ثبت کنید.</div>'; return; }
          const sumAlloc = dist.reduce((s, d) => s + d.amount, 0);

          box.innerHTML = `
            <div class="table-wrap" style="max-height:240px;">
              <table style="min-width:0;">
                <thead>
                  <tr>
                    <th>واحد</th>
                    <th>مبنای محاسبه</th>
                    <th>سهم شارژ واحد</th>
                  </tr>
                </thead>
                <tbody>
                  ${dist.map(d => `
                    <tr>
                      <td>واحد ${Num.formatText(d.unit.unitNumber)}</td>
                      <td>${method === 'area' ? `${Num.format(d.unit.area)} متر` : (method === 'residents' ? `${Num.format(d.unit.residentsCount || 1)} نفر` : method === 'parking' ? `${Num.format(d.unit.parkingCount || 0)} پارکینگ` : 'مساوی')}</td>
                      <td><strong>${Num.money(d.amount)}</strong></td>
                    </tr>
                  `).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="2">جمع کل تسهیم (${Num.format(activeUnits.length)} واحد)</td>
                    <td>${Num.money(sumAlloc)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `;
        },

        chargeHistory() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('chgHistSearch')?.value || '');
            const fromD = document.getElementById('chgHistFromDate')?.value || '';
            const toD = document.getElementById('chgHistToDate')?.value || '';
            const fromAmountInput = document.getElementById('chgHistFromAmount')?.value || '';
            const toAmountInput = document.getElementById('chgHistToAmount')?.value || '';
            const fromAmount = String(fromAmountInput).trim() ? Num.toBaseRial(fromAmountInput) : null;
            const toAmount = String(toAmountInput).trim() ? Num.toBaseRial(toAmountInput) : null;

            const list = DB.forBuilding('charges')
              .map((c, origIdx) => ({ c, origIdx }))
              .filter(({ c }) => {
                if (!Jalali.isInRange(c.issueDate, fromD, toD)) return false;
                const amountBase = Number(c.amount || 0);
                if (fromAmount !== null && amountBase < fromAmount) return false;
                if (toAmount !== null && amountBase > toAmount) return false;
                const u = DB.state.units.find(x => x.id === c.unitId);
                const hay = Num.normalizeSearch(`${c.recordCode || ''} ${c.title} ${c.chargeType} ${u?.unitNumber || ''}`);
                return !q || hay.includes(q);
              })
              .sort((a, z) => {
                const cmp = Jalali.compare(z.c.issueDate, a.c.issueDate);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.c);

            document.getElementById('chgHistTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-muted);">سابقه‌ای یافت نشد.</td></tr>`
              : list.map((c, idx) => {
                  const u = DB.state.units.find(x => x.id === c.unitId);
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(c.recordCode || '-')}</span></td>
                      <td>${Num.formatText(c.issueDate)}</td>
                      <td>${Num.formatText(c.dueDate || '-')}</td>
                      <td><strong>واحد ${Num.formatText(u?.unitNumber || '-')}</strong></td>
                      <td>${UI.esc(c.chargeType || 'شارژ جاری')}</td>
                      <td>${c.issuanceType === 'automatic' || c.isAutomatic || String(c.chargeType||'').includes('خودکار') ? 'خودکار' : 'دستی'}</td>
                      <td>${UI.esc(c.title)}</td>
                      <td><strong>${Num.money(c.amount)}</strong></td>
                      <td class="no-print"><button type="button" class="btn btn-teal btn-sm" onclick="Modals.chargeDetail('${c.id}')">مشاهده</button></td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            `سوابق شارژهای صادرشده (${b.name})`,
            'مشاهده، فیلتر زمانی، ویرایش یا حذف قبوض شارژ صادرشده برای واحدها',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div class="toolbar-filters"><input type="text" id="chgHistSearch" class="form-control" style="width:320px;max-width:100%;" placeholder="جستجو واحد، کد یا عنوان..." oninput="Pages._chgHistRender()" /></div>
                  <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
                    <div class="journal-date-range">${Jalali.renderRangeFilter('chgHist', 'Pages._chgHistRender')}</div>
                    <div class="journal-amount-range" style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px 12px;">
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="chgHistFromAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">از مبلغ</label><input type="text" inputmode="decimal" id="chgHistFromAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداقل مبلغ" oninput="Pages._chgHistRender()" /></div>
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="chgHistToAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">تا مبلغ</label><input type="text" inputmode="decimal" id="chgHistToAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداکثر مبلغ" oninput="Pages._chgHistRender()" /></div>
                      <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('chgHistFromAmount').value='';document.getElementById('chgHistToAmount').value='';Pages._chgHistRender();">پاک کردن فیلتر مبلغ</button>
                    </div>
                  </div>
                </div>
                <button type="button" class="btn btn-outline btn-sm" onclick="UI.printCurrentPage('سوابق شارژهای صادرشده')">🖨️ چاپ</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شماره سند</th>
                      <th>تاریخ صدور</th>
                      <th>سررسید</th>
                      <th>واحد</th>
                      <th>نوع شارژ</th>
                      <th>نوع صدور</th>
                      <th>عنوان شارژ</th>
                      <th>مبلغ شارژ</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="chgHistTbody"></tbody>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('chgHist', renderTable);
          this._chgHistRender = renderTable;
          renderTable();
        },

        chargeDiscounts() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const list = DB.forBuilding('discounts')
              .map((d, origIdx) => ({ d, origIdx }))
              .sort((a, z) => {
                const cmp = Jalali.compare(z.d.date, a.d.date);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.d);

            document.getElementById('discTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-muted);">تخفیف یا تعدیلی ثبت نشده است.</td></tr>`
              : list.map((d, idx) => {
                  const u = DB.state.units.find(x => x.id === d.unitId);
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(d.recordCode || '-')}</span></td>
                      <td>${Num.formatText(d.date)}</td>
                      <td><strong>واحد ${Num.formatText(u?.unitNumber || '-')}</strong></td>
                      <td>${Num.money(d.originalAmount)}</td>
                      <td>${Num.format(d.percent)}٪</td>
                      <td style="color:var(--success);font-weight:700;">${Num.money(d.discountAmount)}</td>
                      <td><strong>${Num.money(d.netAmount)}</strong></td>
                      <td>${UI.esc(d.reason || '-')}</td>
                      <td class="no-print"><button type="button" class="btn btn-teal btn-sm" onclick="Modals.discountDetail('${d.id}')">مشاهده</button></td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            `تخفیف‌ها و تعدیلات شارژ (${b.name})`,
            'ثبت و ویرایش تخفیف درصدی یا مبلغی برای واحدها با اعمال خودکار در کارتکس واحد و ثبت در دفتر اصلاحات',
            `
              <div class="toolbar-bar">
                <span>تخفیف‌های ثبت‌شده به‌صورت بستانکار در کارتکس واحد و کاهنده شارژ خالص قابل وصول لحاظ می‌شوند.</span>
                <button type="button" class="btn btn-teal" onclick="Modals.discountForm()">+ ثبت تخفیف / تعدیل جدید</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شماره سند</th>
                      <th>تاریخ</th>
                      <th>واحد</th>
                      <th>مبلغ شارژ اولیه</th>
                      <th>درصد تخفیف</th>
                      <th>مبلغ تخفیف</th>
                      <th>مبلغ خالص</th>
                      <th>علت تخفیف</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="discTbody"></tbody>
                </table>
              </div>
            `
          );
          renderTable();
        },

        receipts() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('recSearch')?.value || '');
            const fromD = document.getElementById('recPageFromDate')?.value || '';
            const toD = document.getElementById('recPageToDate')?.value || '';
            const fromAmountRaw = Num.toLatin(document.getElementById('recFromAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const toAmountRaw = Num.toLatin(document.getElementById('recToAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const fromAmount = fromAmountRaw === '' ? null : Number(fromAmountRaw);
            const toAmount = toAmountRaw === '' ? null : Number(toAmountRaw);

            const list = DB.forBuilding('receipts')
              .map((r, origIdx) => ({ r, origIdx }))
              .filter(({ r }) => {
                if (!Jalali.isInRange(r.date, fromD, toD)) return false;
                const amount = Num.fromBaseRial(Number(r.amount || 0));
                if (fromAmount !== null && amount < fromAmount) return false;
                if (toAmount !== null && amount > toAmount) return false;
                const u = DB.state.units.find(x => x.id === r.unitId);
                const c = DB.state.contractors.find(x => x.id === r.contractorId);
                const payerTxt = r.payerType === 'contractor' ? (c?.name || 'پیمانکار') : (r.payerType === 'misc' ? 'درآمد متفرقه' : (u?.unitNumber || ''));
                const hay = Num.normalizeSearch(`${r.recordCode || r.voucherNo || ''} ${payerTxt} ${r.desc || ''} ${r.refNo || ''}`);
                return !q || hay.includes(q);
              })
              .sort((a, z) => {
                const cmp = Jalali.compare(z.r.date, a.r.date);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.r);

            const sum = list.reduce((s, r) => s + Number(r.amount || 0), 0);

            document.getElementById('recTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">سند دریافتی در این بازه ثبت نشده است.</td></tr>`
              : list.map((r, idx) => {
                  const u = DB.state.units.find(x => x.id === r.unitId);
                  const c = DB.state.contractors.find(x => x.id === r.contractorId);
                  const a = DB.state.accounts.find(x => x.id === r.accountId);
                  const accInactive = a && a.active === false;
                  const payerLabel = r.payerType === 'contractor' && c
                    ? `<strong>${UI.esc(c.name)}</strong> <span class="badge-pill badge-info">پیمانکار</span>`
                    : (u ? `<strong>واحد ${Num.formatText(u.unitNumber)}</strong>` : `<span class="badge-pill badge-warning">درآمد متفرقه</span>`);

                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(r.recordCode || r.voucherNo || '-')}</span></td>
                      <td>${Num.formatText(r.date)}</td>
                      <td>${payerLabel}</td>
                      <td><strong style="color:var(--success);">${Num.money(r.amount)}</strong></td>
                      <td>${UI.esc(r.desc || '-')}</td>
                      <td>${UI.esc(a?.name || '-')} ${accInactive ? '<span class="badge-pill badge-neutral">غیرفعال</span>' : ''}</td>
                      <td>${Attachments.renderList(r.attachments)}</td>
                      <td class="no-print record-operation-col">
                        <button type="button" class="btn btn-teal btn-sm" onclick="Modals.receiptDetail('${r.id}')">مشاهده</button>
                      </td>
                    </tr>
                  `;
                }).join('');

            document.getElementById('recTfoot').innerHTML = `
              <tr>
                <td colspan="4">جمع کل دریافت‌ها (${Num.format(list.length)} سند)</td>
                <td colspan="5" style="color:var(--success);">${Num.money(sum)}</td>
              </tr>
            `;
          };

          root.innerHTML = UI.pageShell(
            `ثبت دریافت‌های شارژ و درآمدها (${b.name})`,
            'ثبت واریزی واحدها، پیمانکاران و درآمدهای متفرقه با صدور رسید رسمی و به‌روزرسانی آنی کارتکس و حساب بانکی',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div class="toolbar-filters"><input type="text" id="recSearch" class="form-control" style="max-width:320px;width:320px;" placeholder="جستجو پرداخت‌کننده، کد یا شرح..." oninput="Pages._recRender()" /></div>
                  <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
                    <div class="journal-date-range">${Jalali.renderRangeFilter('recPage', 'Pages._recRender')}</div>
                    <div class="journal-amount-range" style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px 12px;">
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="recFromAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">از مبلغ</label><input type="text" inputmode="decimal" id="recFromAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداقل مبلغ" oninput="Pages._recRender()" /></div>
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="recToAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">تا مبلغ</label><input type="text" inputmode="decimal" id="recToAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداکثر مبلغ" oninput="Pages._recRender()" /></div>
                      <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('recFromAmount').value='';document.getElementById('recToAmount').value='';Pages._recRender();">پاک کردن فیلتر مبلغ</button>
                    </div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="UI.printCurrentPage('گزارش دریافت‌های ساختمان')">🖨️ چاپ</button>
                  <button type="button" class="btn btn-teal" onclick="Modals.receiptForm()">+ ثبت دریافت جدید</button>
                </div>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شماره سند</th>
                      <th>تاریخ</th>
                      <th>نام پرداخت‌کننده</th>
                      <th>مبلغ دریافتی</th>
                      <th>توضیحات</th>
                      <th>حساب مقصد</th>
                      <th>ضمائم</th>
                      <th class="no-print record-operation-col">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="recTbody"></tbody>
                  <tfoot id="recTfoot"></tfoot>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('recPage', renderTable);
          this._recRender = renderTable;
          renderTable();
        },

        payments() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('paySearch')?.value || '');
            const fromD = document.getElementById('payPageFromDate')?.value || '';
            const toD = document.getElementById('payPageToDate')?.value || '';
            const fromAmountRaw = Num.toLatin(document.getElementById('payFromAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const toAmountRaw = Num.toLatin(document.getElementById('payToAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const fromAmount = fromAmountRaw === '' ? null : Number(fromAmountRaw);
            const toAmount = toAmountRaw === '' ? null : Number(toAmountRaw);

            const list = DB.forBuilding('payments')
              .map((p, origIdx) => ({ p, origIdx }))
              .filter(({ p }) => {
                if (!Jalali.isInRange(p.date, fromD, toD)) return false;
                const amount = Num.fromBaseRial(Number(p.amount || 0));
                if (fromAmount !== null && amount < fromAmount) return false;
                if (toAmount !== null && amount > toAmount) return false;
                const c = DB.state.contractors.find(x => x.id === p.contractorId);
                const u = DB.state.units.find(x => x.id === p.unitId);
                const hay = Num.normalizeSearch(`${p.recordCode || p.voucherNo || ''} ${c?.name || ''} ${u?.unitNumber || ''} ${p.desc || ''}`);
                return !q || hay.includes(q);
              })
              .sort((a, z) => {
                const cmp = Jalali.compare(z.p.date, a.p.date);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.p);

            const sum = list.reduce((s, p) => s + Number(p.amount || 0), 0);

            document.getElementById('payTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-muted);">سند پرداختی ثبت نشده است.</td></tr>`
              : list.map((p, idx) => {
                  const c = DB.state.contractors.find(x => x.id === p.contractorId);
                  const u = DB.state.units.find(x => x.id === p.unitId);
                  const a = DB.state.accounts.find(x => x.id === p.accountId);
                  const accInactive = a && a.active === false;
                  const payeeName = p.payeeType === 'unit' && u
                    ? `واحد ${Num.formatText(u.unitNumber)} (استرداد)`
                    : (c?.name || 'متفرقه');

                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(p.recordCode || p.voucherNo || '-')}</span></td>
                      <td>${Num.formatText(p.date)}</td>
                      <td><strong>${UI.esc(payeeName)}</strong></td>
                      <td>${p.expenseId || p.expensePaymentType ? '<span class="badge-pill badge-info">مرتبط با فاکتور</span>' : '<span class="badge-pill badge-neutral">مستقل</span>'}</td>
                      <td><strong style="color:var(--danger);">${Num.money(p.amount)}</strong></td>
                      <td>${UI.esc(p.desc || '-')}</td>
                      <td>${UI.esc(a?.name || '-')} ${accInactive ? '<span class="badge-pill badge-neutral">غیرفعال</span>' : ''}</td>
                      <td>${Attachments.renderList(p.attachments)}</td>
                      <td class="no-print record-operation-col">
                        <button type="button" class="btn btn-teal btn-sm" onclick="Modals.paymentDetail('${p.id}')">مشاهده</button>
                      </td>
                    </tr>
                  `;
                }).join('');

            document.getElementById('payTfoot').innerHTML = `
              <tr>
                <td colspan="5">جمع کل پرداخت‌ها (${Num.format(list.length)} سند)</td>
                <td colspan="5" style="color:var(--danger);">${Num.money(sum)}</td>
              </tr>
            `;
          };

          root.innerHTML = UI.pageShell(
            `ثبت پرداخت به پیمانکاران و واحدها (${b.name})`,
            'ثبت پرداخت‌های هزینه‌ای، تسویه پیمانکاران و استرداد وجه بستانکاری واحدها',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div class="toolbar-filters"><input type="text" id="paySearch" class="form-control" style="max-width:320px;width:320px;" placeholder="جستجو پیمانکار، کد یا شرح..." oninput="Pages._payRender()" /></div>
                  <div class="payment-page-filter-row">
                    <div class="journal-date-range payment-page-date-filter">${Jalali.renderRangeFilter('payPage', 'Pages._payRender')}</div>
                    <div class="journal-amount-range payment-page-amount-filter">
                      <div class="payment-filter-field"><label for="payFromAmount">از مبلغ</label><input type="text" inputmode="decimal" id="payFromAmount" class="form-control amount-range-input" placeholder="حداقل مبلغ" oninput="Pages._payRender()" /></div>
                      <div class="payment-filter-field"><label for="payToAmount">تا مبلغ</label><input type="text" inputmode="decimal" id="payToAmount" class="form-control amount-range-input" placeholder="حداکثر مبلغ" oninput="Pages._payRender()" /></div>
                      <button type="button" class="btn btn-outline btn-sm payment-filter-clear" onclick="document.getElementById('payFromAmount').value='';document.getElementById('payToAmount').value='';Pages._payRender();">پاک کردن فیلتر مبلغ</button>
                    </div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="UI.printCurrentPage('گزارش پرداخت‌های ساختمان')">🖨️ چاپ</button>
                  <button type="button" class="btn btn-teal" onclick="Modals.paymentForm()">+ ثبت پرداخت جدید</button>
                </div>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شماره سند</th>
                      <th>تاریخ</th>
                      <th>دریافت‌کننده وجه</th>
                      <th>ارتباط با فاکتور</th><th>مبلغ پرداختی</th>
                      <th>شرح پرداخت</th>
                      <th>حساب مبدأ</th>
                      <th>ضمائم</th>
                      <th class="no-print record-operation-col">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="payTbody"></tbody>
                  <tfoot id="payTfoot"></tfoot>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('payPage', renderTable);
          this._payRender = renderTable;
          renderTable();
        },

        expenses() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('expSearch')?.value || '');
            const fromD = document.getElementById('expPageFromDate')?.value || '';
            const toD = document.getElementById('expPageToDate')?.value || '';
            const fromAmountRaw = Num.toLatin(document.getElementById('expFromAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const toAmountRaw = Num.toLatin(document.getElementById('expToAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const fromAmount = fromAmountRaw === '' ? null : Number(fromAmountRaw);
            const toAmount = toAmountRaw === '' ? null : Number(toAmountRaw);
            const statusF = document.getElementById('expPaidFilter')?.value || 'all';

            const list = DB.forBuilding('expenses')
              .map((e, origIdx) => ({ e, origIdx }))
              .filter(({ e }) => {
                if (!Jalali.isInRange(e.date, fromD, toD)) return false;
                const amount = Num.fromBaseRial(Number(e.amount || 0));
                if (fromAmount !== null && amount < fromAmount) return false;
                if (toAmount !== null && amount > toAmount) return false;
                const isPaid = (Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0)) <= 0;
                if (statusF === 'paid' && !isPaid) return false;
                if (statusF === 'unpaid' && isPaid) return false;
                const c = DB.state.contractors.find(x => x.id === e.contractorId);
                const g = DB.state.expenseGroups.find(x => x.id === e.groupId);
                const h = DB.state.expenseHeads.find(x => x.id === e.headId);
                const hay = Num.normalizeSearch(`${e.recordCode || ''} ${e.title} ${c?.name || ''} ${g?.title || ''} ${h?.title || ''}`);
                return !q || hay.includes(q);
              })
              .sort((a, z) => {
                const cmp = Jalali.compare(z.e.date, a.e.date);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.e);

            const sum = list.reduce((s, e) => s + Number(e.amount || 0), 0);

            document.getElementById('expTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-muted);">هزینه یا فاکتوری ثبت نشده است.</td></tr>`
              : list.map((e, idx) => {
                  const c = DB.state.contractors.find(x => x.id === e.contractorId);
                  const g = DB.state.expenseGroups.find(x => x.id === e.groupId);
                  const h = DB.state.expenseHeads.find(x => x.id === e.headId);
                  const paid = Number(e.paidAmount || 0);
                  const outstanding = Math.max(0, Number(e.amount || 0) + Number(e.carriedIn||0) - paid - Number(e.carriedOut||0));
                  const isPaid = outstanding <= 0;
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(e.recordCode || '-')}</span></td>
                      <td>${Num.formatText(e.date)}</td>
                      <td><strong>${UI.esc(c?.name || 'متفرقه')}</strong></td>
                      <td>${UI.esc(g ? `${Num.formatText(g.code)} - ${g.title}` : '-')}</td>
                      <td>${UI.esc(h ? `${Num.formatText(h.code)} - ${h.title}` : '-')}</td>
                      <td><span class="badge-pill ${isPaid ? 'badge-success' : 'badge-warning'}">${isPaid ? 'تسویه‌شده' : (paid > 0 ? 'دارای بیعانه / مانده‌دار' : 'بستانکار / در انتظار')}</span><div style="font-size:10px;color:var(--text-muted);margin-top:3px;">مانده: ${Num.money(outstanding)}</div></td>
                      <td><strong>${Num.money(e.amount)}</strong></td>
                      <td>${Attachments.renderList(e.attachments)}</td>
                      <td class="no-print">
                        <button type="button" class="btn btn-teal btn-sm" onclick="Modals.expenseDetail('${e.id}')">مشاهده</button>
                      </td>
                    </tr>
                  `;
                }).join('');

            document.getElementById('expTfoot').innerHTML = `
              <tr>
                <td colspan="7">جمع کل هزینه‌ها (${Num.format(list.length)} فاکتور)</td>
                <td colspan="3" style="color:var(--danger);">${Num.money(sum)}</td>
              </tr>
            `;
          };

          root.innerHTML = UI.pageShell(
            `ثبت هزینه‌ها و فاکتورها (${b.name})`,
            'ثبت فاکتورهای خرید و خدمات با ساختار سه‌سطحی (گروه هزینه ← سرفصل ← عنوان هزینه) و ثبت بستانکاری پیمانکار',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div class="toolbar-filters" style="display:flex;gap:8px;flex-wrap:wrap;">
                    <input type="text" id="expSearch" class="form-control" style="max-width:320px;width:320px;" placeholder="جستجو پیمانکار، کد یا سرفصل..." oninput="Pages._expRender()" />
                    <select id="expPaidFilter" class="form-control" style="width:190px;max-width:100%;" onchange="Pages._expRender()" aria-label="فیلتر وضعیت تسویه"><option value="all">همه وضعیت‌های تسویه</option><option value="paid">تسویه‌شده</option><option value="unpaid">بستانکار / در انتظار</option></select>
                  </div>
                  <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
                    <div class="journal-date-range">${Jalali.renderRangeFilter('expPage', 'Pages._expRender')}</div>
                    <div class="journal-amount-range" style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px 12px;">
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="expFromAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">از مبلغ</label><input type="text" inputmode="decimal" id="expFromAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداقل مبلغ" oninput="Pages._expRender()" /></div>
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="expToAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">تا مبلغ</label><input type="text" inputmode="decimal" id="expToAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداکثر مبلغ" oninput="Pages._expRender()" /></div>
                      <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('expFromAmount').value='';document.getElementById('expToAmount').value='';Pages._expRender();">پاک کردن فیلتر مبلغ</button>
                    </div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="UI.printCurrentPage('گزارش هزینه‌ها و فاکتورها')">🖨️ چاپ</button>
                  <button type="button" class="btn btn-teal" onclick="Modals.expenseForm()">+ ثبت هزینه / فاکتور جدید</button>
                </div>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شماره سند</th>
                      <th>تاریخ</th>
                      <th>پیمانکار / فروشنده</th>
                      <th>سرگروه هزینه</th>
                      <th>سرفصل هزینه</th>
                      <th>وضعیت تسویه</th>
                      <th>مبلغ کل</th>
                      <th>ضمائم</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="expTbody"></tbody>
                  <tfoot id="expTfoot"></tfoot>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('expPage', renderTable);
          this._expRender = renderTable;
          renderTable();
        },

        personTransfers() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');
          const peopleLabel = (unitId, partyType, personName) => {
            const u = DB.state.units.find(x => x.id === unitId);
            return `${partyType === 'tenant' ? 'مستأجر' : 'مالک'} ${personName || '—'} / واحد ${u?.unitNumber || '—'}`;
          };
          const list = DB.forBuilding('personTransfers').slice().sort((a,z) => Jalali.compare(z.date,a.date));
          root.innerHTML = UI.pageShell(
            `انتقال بدهی و طلب بین اشخاص و واحدها (${b.name})`,
            'ثبت اسناد غیرنقدی برای جابه‌جایی بدهی یا طلب میان مالک و مستأجر یک واحد یا اشخاص واحدهای مختلف همین ساختمان',
            `
              <div class="toolbar-bar" style="justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <div style="font-size:12px;color:var(--text-muted);">این سند هیچ تغییری در بانک یا صندوق ایجاد نمی‌کند و فقط مانده حساب اشخاص / واحدها را منتقل می‌کند.</div>
                <button type="button" class="btn btn-teal" onclick="Modals.personTransferForm()">+ ثبت انتقال بدهی / طلب</button>
              </div>
              <div class="table-wrap"><table>
                <thead><tr><th>ردیف</th><th>شماره سند</th><th>تاریخ</th><th>نوع انتقال</th><th>از شخص / واحد</th><th>به شخص / واحد</th><th>مبلغ</th><th>شرح</th><th>ضمائم</th><th class="no-print">عملیات</th></tr></thead>
                <tbody>${list.length ? list.map((t,i)=>`<tr><td>${Num.format(i+1)}</td><td>${UI.esc(t.recordCode||'-')}</td><td>${Num.formatText(t.date)}</td><td>${t.transferKind==='claim'?'انتقال طلب':'انتقال بدهی'}</td><td>${UI.esc(peopleLabel(t.fromUnitId,t.fromPartyType,t.fromPersonName))}</td><td>${UI.esc(peopleLabel(t.toUnitId,t.toPartyType,t.toPersonName))}</td><td><strong>${Num.money(t.amount)}</strong></td><td>${UI.esc(t.desc||'-')}</td><td>${Attachments.renderList(t.attachments||[])}</td><td class="no-print"><button class="btn btn-teal btn-sm" onclick="Modals.personTransferDetail('${t.id}')">مشاهده</button></td></tr>`).join('') : `<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-muted);">هنوز انتقالی بین اشخاص ثبت نشده است.</td></tr>`}</tbody>
              </table></div>
            `
          );
        },

        transfers() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('trSearch')?.value || '');
            const fromD = document.getElementById('trFromDate')?.value || '';
            const toD = document.getElementById('trToDate')?.value || '';
            const fromAmountRaw = Num.toLatin(document.getElementById('trFromAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const toAmountRaw = Num.toLatin(document.getElementById('trToAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const fromAmount = fromAmountRaw === '' ? null : Number(fromAmountRaw);
            const toAmount = toAmountRaw === '' ? null : Number(toAmountRaw);
            const list = DB.forBuilding('transfers')
              .map((t, origIdx) => ({ t, origIdx }))
              .filter(({ t }) => {
                if (!Jalali.isInRange(t.date, fromD, toD)) return false;
                const amount = Num.fromBaseRial(Number(t.amount || 0));
                if (fromAmount !== null && amount < fromAmount) return false;
                if (toAmount !== null && amount > toAmount) return false;
                const fa = DB.state.accounts.find(a => a.id === t.fromAccountId);
                const ta = DB.state.accounts.find(a => a.id === t.toAccountId);
                const hay = Num.normalizeSearch(`${t.recordCode || ''} ${t.date || ''} ${fa?.name || ''} ${ta?.name || ''} ${t.desc || ''} ${t.amount || ''}`);
                return !q || hay.includes(q);
              })
              .sort((a, z) => {
                const cmp = Jalali.compare(z.t.date, a.t.date);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.t);

            document.getElementById('trTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">انتقالی بین حساب‌ها ثبت نشده است.</td></tr>`
              : list.map((t, idx) => {
                  const fa = DB.state.accounts.find(a => a.id === t.fromAccountId);
                  const ta = DB.state.accounts.find(a => a.id === t.toAccountId);
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(t.recordCode || '-')}</span></td>
                      <td>${Num.formatText(t.date)}</td>
                      <td>${UI.esc(fa?.name || '-')}</td>
                      <td>${UI.esc(ta?.name || '-')}</td>
                      <td><strong>${Num.money(t.amount)}</strong></td>
                      <td>${UI.esc(t.desc || '-')}</td>
                      <td>${Attachments.renderList(t.attachments||[])}</td>
                      <td class="no-print">
                        <button type="button" class="btn btn-teal btn-sm" onclick="Modals.transferDetail('${t.id}')">مشاهده</button>
                      </td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            `انتقال بین حساب‌ها (${b.name})`,
            'جابه‌جایی وجه بین حساب‌های بانکی و صندوق نقدی ساختمان بدون تغییر در جمع کل نقدینگی',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div class="toolbar-filters"><input type="search" id="trSearch" class="form-control" style="width:320px;max-width:100%;" placeholder="جستجو در شرح، شماره سند و حساب‌ها..." oninput="Pages._trRender()" /></div>
                  <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
                    <div class="journal-date-range">${Jalali.renderRangeFilter('tr', 'Pages._trRender')}</div>
                    <div class="journal-amount-range" style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px 12px;">
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="trFromAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">از مبلغ</label><input type="text" inputmode="decimal" id="trFromAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداقل مبلغ" oninput="Pages._trRender()" /></div>
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="trToAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">تا مبلغ</label><input type="text" inputmode="decimal" id="trToAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداکثر مبلغ" oninput="Pages._trRender()" /></div>
                      <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('trFromAmount').value='';document.getElementById('trToAmount').value='';Pages._trRender();">پاک کردن فیلتر مبلغ</button>
                    </div>
                  </div>
                </div>
                <button type="button" class="btn btn-teal" onclick="Modals.transferForm()">+ ثبت انتقال جدید</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شماره سند</th>
                      <th>تاریخ</th>
                      <th>حساب مبدأ</th>
                      <th>حساب مقصد</th>
                      <th>مبلغ انتقال</th>
                      <th>شرح</th>
                      <th>ضمائم</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="trTbody"></tbody>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('tr', renderTable);
          this._trRender = renderTable;
          renderTable();
        },

        reportJournal() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const fromD = document.getElementById('jrFromDate')?.value || '';
            const toD = document.getElementById('jrToDate')?.value || '';
            const q = Num.normalizeSearch(document.getElementById('jrSearch')?.value || '');
            const operationFilter = document.getElementById('jrOperationFilter')?.value || 'all';
            const fromAmountInput = document.getElementById('jrFromAmount')?.value || '';
            const toAmountInput = document.getElementById('jrToAmount')?.value || '';
            const fromAmount = String(fromAmountInput).trim() ? Num.toBaseRial(fromAmountInput) : null;
            const toAmount = String(toAmountInput).trim() ? Num.toBaseRial(toAmountInput) : null;

            const entries = [];

            DB.forBuilding('charges').forEach((c, idx) => {
              const u = DB.state.units.find(x => x.id === c.unitId);
              entries.push({
                date: c.issueDate,
                docCode: c.recordCode || '-',
                docType: 'صدور شارژ',
                collectionName: 'charges',
                recordId: c.id,
                accountTitle: `واحد ${Num.formatText(u?.unitNumber || '-')}`,
                desc: c.title,
                amount: Number(c.amount || 0),
                attachments: c.attachments || [],
                seq: idx
              });
            });

            DB.forBuilding('discounts').forEach((d, idx) => {
              const u = DB.state.units.find(x => x.id === d.unitId);
              entries.push({
                date: d.date,
                docCode: d.recordCode || '-',
                docType: 'تخفیف / تعدیل',
                collectionName: 'discounts',
                recordId: d.id,
                accountTitle: `واحد ${Num.formatText(u?.unitNumber || '-')}`,
                desc: d.reason || 'تخفیف شارژ',
                amount: Number(d.discountAmount || 0),
                attachments: d.attachments || [],
                seq: idx
              });
            });

            DB.forBuilding('receipts').forEach((r, idx) => {
              const u = DB.state.units.find(x => x.id === r.unitId);
              const c = DB.state.contractors.find(x => x.id === r.contractorId);
              const a = DB.state.accounts.find(x => x.id === r.accountId);
              const srcTitle = r.payerType === 'contractor' && c
                ? `پیمانکار: ${c.name}`
                : (u ? `واحد ${Num.formatText(u.unitNumber)}` : 'درآمد متفرقه');
              entries.push({
                date: r.date,
                docCode: r.recordCode || r.voucherNo || '-',
                docType: 'دریافت وجه',
                collectionName: 'receipts',
                recordId: r.id,
                accountTitle: `${a?.name || 'حساب'} ← ${srcTitle}`,
                desc: r.desc || 'دریافت وجه',
                amount: Number(r.amount || 0),
                attachments: r.attachments || [],
                seq: idx
              });
            });

            DB.forBuilding('expenses').forEach((e, idx) => {
              const c = DB.state.contractors.find(x => x.id === e.contractorId);
              entries.push({
                date: e.date,
                docCode: e.recordCode || '-',
                docType: 'ثبت هزینه / فاکتور',
                collectionName: 'expenses',
                recordId: e.id,
                accountTitle: `هزینه: ${e.title}`,
                desc: c ? `پیمانکار: ${c.name}` : (e.desc || '-'),
                amount: Number(e.amount || 0),
                attachments: e.attachments || [],
                seq: idx
              });
            });

            DB.forBuilding('payments').forEach((p, idx) => {
              const c = DB.state.contractors.find(x => x.id === p.contractorId);
              const u = DB.state.units.find(x => x.id === p.unitId);
              const a = DB.state.accounts.find(x => x.id === p.accountId);
              const target = p.payeeType === 'unit' && u ? `واحد ${Num.formatText(u.unitNumber)}` : (c?.name || 'متفرقه');
              entries.push({
                date: p.date,
                docCode: p.recordCode || p.voucherNo || '-',
                docType: 'پرداخت وجه',
                collectionName: 'payments',
                recordId: p.id,
                accountTitle: `${target} ← ${a?.name || 'حساب'}`,
                desc: p.desc || 'پرداخت وجه',
                amount: Number(p.amount || 0),
                attachments: p.attachments || [],
                seq: idx
              });
            });

            DB.forBuilding('personTransfers').forEach((t, idx) => {
              const fromUnit=DB.state.units.find(u=>u.id===t.fromUnitId);
              const toUnit=DB.state.units.find(u=>u.id===t.toUnitId);
              const fromPerson=DB.state.persons.find(p=>p.id===t.fromPersonId);
              const toPerson=DB.state.persons.find(p=>p.id===t.toPersonId);
              entries.push({
                date:t.date, docCode:t.recordCode||'-', docType:t.transferKind==='claim'?'انتقال طلب اشخاص':'انتقال بدهی اشخاص',
                collectionName:'personTransfers', recordId:t.id,
                accountTitle:`غیرنقدی: ${fromPerson?.fullName||'مبدأ'} / واحد ${fromUnit?.unitNumber||'-'} ← ${toPerson?.fullName||'مقصد'} / واحد ${toUnit?.unitNumber||'-'}`,
                desc:t.desc||'انتقال مانده بین اشخاص', amount:Number(t.amount||0), attachments:[], seq:idx
              });
            });

            DB.forBuilding('transfers').forEach((t, idx) => {
              const fa = DB.state.accounts.find(x => x.id === t.fromAccountId);
              const ta = DB.state.accounts.find(x => x.id === t.toAccountId);
              entries.push({
                date: t.date,
                docCode: t.recordCode || '-',
                docType: 'انتقال بین حساب‌ها',
                collectionName: 'transfers',
                recordId: t.id,
                accountTitle: `${ta?.name || '-'} ← ${fa?.name || '-'}`,
                desc: t.desc || 'انتقال داخلی',
                amount: Number(t.amount || 0),
                attachments: t.attachments || [],
                seq: idx
              });
            });

            const filtered = entries
              .filter(en => {
                if (!Jalali.isInRange(en.date, fromD, toD)) return false;
                if (operationFilter !== 'all' && en.docType !== operationFilter) return false;
                if (fromAmount !== null && en.amount < fromAmount) return false;
                if (toAmount !== null && en.amount > toAmount) return false;
                const hay = Num.normalizeSearch(`${en.docCode} ${en.docType} ${en.accountTitle} ${en.desc}`);
                return !q || hay.includes(q);
              })
              .sort((a, z) => {
                const cmp = Jalali.compare(z.date, a.date);
                return cmp !== 0 ? cmp : (z.seq - a.seq);
              });

            let sAmount = 0;
            document.getElementById('jrTbody').innerHTML = filtered.length === 0
              ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">رویداد مالی در این بازه ثبت نشده است.</td></tr>`
              : filtered.map((en, idx) => {
                  sAmount += en.amount;
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td>${Num.formatText(en.date)}</td>
                      <td><span class="rec-code-badge">${UI.esc(en.docCode)}</span></td>
                      <td><span class="badge-pill badge-neutral">${UI.esc(en.docType)}</span></td>
                      <td><strong>${UI.esc(en.accountTitle)}</strong></td>
                      <td>${Num.money(en.amount)}</td>
                      <td>${Attachments.renderList(en.attachments)}</td>
                      <td class="no-print">
                        <button type="button" class="btn btn-teal btn-sm" onclick="Modals.openJournalSourceDoc('${en.collectionName}','${en.recordId}')">مشاهده سند</button>
                      </td>
                    </tr>
                  `;
                }).join('');

            document.getElementById('jrTfoot').innerHTML = `
              <tr>
                <td colspan="5">جمع مبالغ گردش بازه (${Num.format(filtered.length)} سطر)</td>
                <td>${Num.money(sAmount)}</td>
                <td></td>
                <td class="no-print"></td>
              </tr>
            `;
          };

          root.innerHTML = UI.pageShell(
            `دفتر روزنامه (${b.name})`,
            'ثبت سلسله‌مراتبی کلیه رویدادهای مالی ساختمان به ترتیب تاریخ با دسترسی مستقیم به اصل هر سند',
            `
              <div class="toolbar-bar" style="align-items:flex-start;">
                <div style="display:flex;flex-direction:column;gap:10px;flex:1;min-width:0;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <input type="text" id="jrSearch" class="form-control" style="width:320px;max-width:100%;" placeholder="جستجو در شرح، سند یا حساب..." oninput="Pages._jrRender()" />
                    <select id="jrOperationFilter" class="form-control" style="width:220px;max-width:100%;" onchange="Pages._jrRender()" aria-label="فیلتر بر اساس نوع عملیات">
                      <option value="all">همه نوع عملیات</option>
                      <option value="صدور شارژ">صدور شارژ</option>
                      <option value="تخفیف / تعدیل">تخفیف / تعدیل</option>
                      <option value="دریافت وجه">دریافت وجه</option>
                      <option value="ثبت هزینه / فاکتور">ثبت هزینه / فاکتور</option>
                      <option value="پرداخت وجه">پرداخت وجه</option>
                      <option value="انتقال بین حساب‌ها">انتقال بین حساب‌ها</option>
                    </select>
                  </div>
                  <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
                  <div class="journal-date-range">${Jalali.renderRangeFilter('jr', 'Pages._jrRender')}</div>
                  <div class="journal-amount-range" style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px 12px;">
                    <div style="display:flex;flex-direction:column;gap:3px;min-width:145px;">
                      <label for="jrFromAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">از مبلغ</label>
                      <input type="text" inputmode="decimal" id="jrFromAmount" class="form-control amount-range-input" style="max-width:175px;" placeholder="حداقل مبلغ" oninput="Pages._jrRender()" />
                    </div>
                    <div style="display:flex;flex-direction:column;gap:3px;min-width:145px;">
                      <label for="jrToAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">تا مبلغ</label>
                      <input type="text" inputmode="decimal" id="jrToAmount" class="form-control amount-range-input" style="max-width:175px;" placeholder="حداکثر مبلغ" oninput="Pages._jrRender()" />
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('jrFromAmount').value='';document.getElementById('jrToAmount').value='';Pages._jrRender();">پاک کردن فیلتر مبلغ</button>
                  </div>
                  </div>
                  <style>
                    .journal-date-range .date-range-bar{padding:6px 9px;gap:7px;width:max-content;max-width:100%;}
                    .journal-date-range .date-range-item{min-width:118px;}
                    .journal-date-range .date-range-item .form-control{max-width:135px;}
                    @media(max-width:650px){.journal-date-range .date-range-bar{width:100%;}}
                  </style>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="ExportUtil.exportCSV('journal', ['ردیف','تاریخ','شماره سند','نوع عملیات','طرف حساب','مبلغ','ضمائم'], document.getElementById('jrTbody'))">خروجی CSV</button>
                  <button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('دفتر روزنامه ساختمان')">🖨️ چاپ / PDF</button>
                </div>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>تاریخ</th>
                      <th>شماره سند</th>
                      <th>نوع عملیات</th>
                      <th>طرف حساب / شرح مختصر</th>
                      <th>مبلغ</th>
                      <th>ضمائم</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="jrTbody"></tbody>
                  <tfoot id="jrTfoot"></tfoot>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('jr', renderTable);
          this._jrRender = renderTable;
          renderTable();
        },

        reportDebtors() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const stF = document.getElementById('debStatusFilter')?.value || 'all';
            const q = Num.normalizeSearch(document.getElementById('debSearch')?.value || '');
            const rows = DB.forBuilding('units').map(u => {
              const owner = DB.state.persons.find(p => p.id === u.ownerId);
              const tenant = DB.state.persons.find(p => p.id === u.tenantId);
              const l = FinanceEngine.getUnitLedger(u.id);
              return { u, owner, tenant, l };
            }).filter(item => {
              if (stF === 'debtor') return item.l.balance > 0;
              if (stF === 'creditor') return item.l.balance < 0;
              if (stF === 'settled') return item.l.balance === 0;
              return true;
            }).filter(item => {
              const hay = Num.normalizeSearch(`${item.u.unitNumber || ''} ${item.owner?.fullName || ''} ${item.tenant?.fullName || ''}`);
              return !q || hay.includes(q);
            });

            let sGross = 0, sNet = 0, sPaid = 0, sBal = 0;

            document.getElementById('debTbody').innerHTML = rows.length === 0
              ? `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">موردی یافت نشد.</td></tr>`
              : rows.map((item, idx) => {
                  sGross += item.l.grossCharge;
                  sNet += item.l.netCharge;
                  sPaid += item.l.totalPaid;
                  sBal += item.l.balance;

                  let balHtml = `<span class="amt-settled-green">تسویه</span>`;
                  if (item.l.balance > 0) balHtml = `<span style="color:var(--text);">${Num.money(item.l.balance)} (بدهکار)</span>`;
                  else if (item.l.balance < 0) balHtml = `<span style="color:var(--danger);">${Num.money(item.l.balance)} (بستانکار)</span>`;

                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><strong>واحد ${Num.formatText(item.u.unitNumber)}</strong></td>
                      <td>${UI.esc(item.owner?.fullName || '-')}</td>
                      <td>${item.tenant ? UI.esc(item.tenant.fullName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                      <td>${Num.money(item.l.grossCharge)}</td>
                      <td>${Num.money(item.l.netCharge)}</td>
                      <td style="color:var(--success);">${Num.money(item.l.totalPaid)}</td>
                      <td>${balHtml}</td>
                      <td class="no-print"><button type="button" class="btn btn-teal btn-sm" onclick="Modals.unitLedger('${item.u.id}')">مشاهده کارتکس مالی</button></td>
                    </tr>
                  `;
                }).join('');

            const netBalHtml = sBal > 0
              ? `<span style="color:var(--text);">${Num.money(sBal)} (بدهکار)</span>`
              : (sBal < 0
                  ? `<span style="color:var(--danger);">${Num.money(sBal)} (بستانکار)</span>`
                  : `<span class="amt-settled-green">تسویه</span>`);

            document.getElementById('debTfoot').innerHTML = `
              <tr>
                <td colspan="4">جمع کل (${Num.format(rows.length)} واحد)</td>
                <td>${Num.money(sGross)}</td>
                <td>${Num.money(sNet)}</td>
                <td style="color:var(--success);">${Num.money(sPaid)}</td>
                <td>${netBalHtml}</td>
                <td class="no-print"></td>
              </tr>
            `;
          };

          root.innerHTML = UI.pageShell(
            `کارتکس مالی واحدها (بدهکاران و بستانکاران — ${b.name})`,
            'خلاصه وضعیت حساب هر واحد و دسترسی به ریز گردش کارتکس با قابلیت چاپ چندصفحه‌ای',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters" style="display:flex;gap:8px;flex-wrap:wrap;">
                  <input type="search" id="debSearch" class="form-control" style="width:300px;max-width:100%;" placeholder="جستجو نام مالک، مستأجر یا شماره واحد..." oninput="Pages._debRender()" />
                  <select id="debStatusFilter" class="form-control" style="max-width:220px;" onchange="Pages._debRender()">
                    <option value="all">همه واحدها</option>
                    <option value="debtor">فقط واحدهای بدهکار</option>
                    <option value="creditor">فقط واحدهای بستانکار</option>
                    <option value="settled">واحدهای تسویه‌شده</option>
                  </select>
                </div>
                <button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('گزارش وضعیت مالی واحدهای ساختمان')">🖨️ چاپ / PDF</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>واحد</th>
                      <th>مالک</th>
                      <th>مستأجر</th>
                      <th>شارژ ناخالص</th>
                      <th>شارژ خالص</th>
                      <th>جمع پرداختی</th>
                      <th>مانده نهایی</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="debTbody"></tbody>
                  <tfoot id="debTfoot"></tfoot>
                </table>
              </div>
            `
          );
          this._debRender = renderTable;
          renderTable();
        },

        reportContractors() {
          this.contractors();
        },

        reportAccounts() {
          this.accounts();
        },

        reportExpenses() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const fromD = document.getElementById('reExpFromDate')?.value || '';
            const toD = document.getElementById('reExpToDate')?.value || '';
            const grpF = document.getElementById('reExpGroupFilter')?.value || 'all';
            const headF = document.getElementById('reExpHeadFilter')?.value || 'all';
            const paidF = document.getElementById('reExpPaidFilter')?.value || 'all';
            const q = Num.normalizeSearch(document.getElementById('reExpSearch')?.value || '');
            const fromAmountRaw = Num.toLatin(document.getElementById('reExpFromAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const toAmountRaw = Num.toLatin(document.getElementById('reExpToAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const fromAmount = fromAmountRaw === '' ? null : Number(fromAmountRaw);
            const toAmount = toAmountRaw === '' ? null : Number(toAmountRaw);

            const list = DB.forBuilding('expenses').filter(e => {
              if (!Jalali.isInRange(e.date, fromD, toD)) return false;
              if (grpF !== 'all' && e.groupId !== grpF) return false;
              if (headF !== 'all' && e.headId !== headF) return false;
              const isPaid = (Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0)) <= 0;
              if (paidF === 'paid' && !isPaid) return false;
              if (paidF === 'unpaid' && isPaid) return false;
              const amount = Num.fromBaseRial(Number(e.amount || 0));
              if (fromAmount !== null && amount < fromAmount) return false;
              if (toAmount !== null && amount > toAmount) return false;
              const g = DB.state.expenseGroups.find(x => x.id === e.groupId);
              const h = DB.state.expenseHeads.find(x => x.id === e.headId);
              const c = DB.state.contractors.find(x => x.id === e.contractorId);
              const hay = Num.normalizeSearch(`${e.recordCode || ''} ${e.date || ''} ${e.title || ''} ${c?.name || ''} ${g?.code || ''} ${g?.title || ''} ${h?.code || ''} ${h?.title || ''} ${e.amount || ''} ${Num.format(Num.fromBaseRial(Number(e.amount || 0)))}`);
              return !q || hay.includes(q);
            });

            const total = list.reduce((s, e) => s + Number(e.amount || 0), 0);

            document.getElementById('reExpTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">هزینه‌ای در این بازه یافت نشد.</td></tr>`
              : list.map((e, idx) => {
                  const g = DB.state.expenseGroups.find(x => x.id === e.groupId);
                  const h = DB.state.expenseHeads.find(x => x.id === e.headId);
                  const c = DB.state.contractors.find(x => x.id === e.contractorId);
                  const isPaid = (Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0)) <= 0;
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(e.recordCode || '-')}</span></td>
                      <td>${Num.formatText(e.date)}</td>
                      <td>${UI.esc(g?.title || '-')} / ${UI.esc(h?.title || '-')}</td>
                      <td><strong>${UI.esc(e.title)}</strong></td>
                      <td>${UI.esc(c?.name || 'متفرقه')}</td>
                      <td><span class="badge-pill ${isPaid ? 'badge-success' : 'badge-warning'}">${isPaid ? 'تسویه‌شده' : 'تسویه‌نشده'}</span><div style="font-size:10px;color:var(--text-muted);margin-top:3px;">مانده: ${Num.money(Math.max(0,Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0)))}</div></td>
                      <td><strong>${Num.money(e.amount)}</strong></td>
                      <td class="no-print"><button type="button" class="btn btn-teal btn-sm" onclick="Modals.expenseDetail('${e.id}')">مشاهده سند</button></td>
                    </tr>
                  `;
                }).join('');

            document.getElementById('reExpTfoot').innerHTML = `
              <tr>
                <td colspan="7">جمع کل هزینه‌های گزارش (${Num.format(list.length)} مورد)</td>
                <td style="color:var(--danger);">${Num.money(total)}</td>
                <td></td>
              </tr>
            `;
          };

          root.innerHTML = UI.pageShell(
            `گزارش جامع هزینه‌های ساختمان (${b.name})`,
            'فیلتر هزینه‌ها بر اساس بازه زمانی و گروه هزینه‌ای با قابلیت چاپ و خروجی اکسل',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:12px;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <input type="search" id="reExpSearch" class="form-control" style="width:320px;max-width:100%;" placeholder="جستجو در مبلغ، پیمانکار، عنوان هزینه، گروه و سرفصل..." oninput="Pages._reExpRender()" />
                    <select id="reExpGroupFilter" class="form-control" style="width:220px;max-width:100%;" onchange="Pages._reExpGroupChanged()" aria-label="فیلتر گروه هزینه">
                      <option value="all">همه گروه‌های هزینه</option>
                      ${DB.state.expenseGroups.map(g => `<option value="${g.id}">${UI.esc(g.title)}</option>`).join('')}
                    </select>
                    <select id="reExpHeadFilter" class="form-control" style="width:240px;max-width:100%;" onchange="Pages._reExpRender()" aria-label="فیلتر سرفصل هزینه">
                      <option value="all">همه سرفصل‌های هزینه</option>
                      ${DB.state.expenseHeads.map(h => `<option value="${h.id}" data-group="${h.groupId}">${UI.esc(h.title)}</option>`).join('')}
                    </select>
                    <select id="reExpPaidFilter" class="form-control" style="width:170px;max-width:100%;" onchange="Pages._reExpRender()" aria-label="فیلتر وضعیت تسویه">
                      <option value="all">همه وضعیت‌های تسویه</option>
                      <option value="paid">فقط تسویه‌شده</option>
                      <option value="unpaid">فقط تسویه‌نشده</option>
                    </select>
                  </div>
                  <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
                    <div class="journal-date-range">${Jalali.renderRangeFilter('reExp', 'Pages._reExpRender')}</div>
                    <div class="journal-amount-range" style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px 12px;">
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;">
                        <label for="reExpFromAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">از مبلغ</label>
                        <input type="text" inputmode="decimal" id="reExpFromAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداقل مبلغ" oninput="Pages._reExpRender()" />
                      </div>
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;">
                        <label for="reExpToAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">تا مبلغ</label>
                        <input type="text" inputmode="decimal" id="reExpToAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداکثر مبلغ" oninput="Pages._reExpRender()" />
                      </div>
                      <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('reExpFromAmount').value='';document.getElementById('reExpToAmount').value='';Pages._reExpRender();">پاک کردن فیلتر مبلغ</button>
                    </div>
                  </div>
                  <style>
                    .journal-date-range .date-range-bar{padding:6px 9px;gap:7px;width:max-content;max-width:100%;}
                    .journal-date-range .date-range-item{min-width:118px;}
                    .journal-date-range .date-range-item .form-control{max-width:135px;}
                    @media(max-width:650px){.journal-date-range .date-range-bar{width:100%;}}
                  </style>
                </div>
                <button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('گزارش هزینه‌های ساختمان')">🖨️ چاپ / PDF</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شماره سند</th>
                      <th>تاریخ</th>
                      <th>گروه و سرفصل</th>
                      <th>عنوان هزینه</th>
                      <th>پیمانکار</th>
                      <th>وضعیت تسویه</th>
                      <th>مبلغ</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="reExpTbody"></tbody>
                  <tfoot id="reExpTfoot"></tfoot>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('reExp', renderTable);
          this._reExpRender = renderTable;
          this._reExpGroupChanged = () => {
            const groupId = document.getElementById('reExpGroupFilter')?.value || 'all';
            const headSelect = document.getElementById('reExpHeadFilter');
            if (headSelect) {
              const heads = DB.state.expenseHeads.filter(h => groupId === 'all' || h.groupId === groupId);
              headSelect.innerHTML = `<option value="all">${groupId === 'all' ? 'همه سرفصل‌های هزینه' : 'همه سرفصل‌های این گروه'}</option>` + heads.map(h => `<option value="${h.id}">${Num.formatText(h.code)} - ${UI.esc(h.title)}</option>`).join('');
              headSelect.value = 'all';
            }
            renderTable();
          };
          renderTable();
        },

        reportExpenseAllocation() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const fromD = document.getElementById('reAllocFromDate')?.value || '';
            const toD = document.getElementById('reAllocToDate')?.value || '';
            const grpF = document.getElementById('reAllocGroupFilter')?.value || 'all';
            const headF = document.getElementById('reAllocHeadFilter')?.value || 'all';
            const paidF = document.getElementById('reAllocPaidFilter')?.value || 'all';
            const allocF = document.getElementById('reAllocMethodFilter')?.value || 'all';
            const q = Num.normalizeSearch(document.getElementById('reAllocSearch')?.value || '');
            const fromAmountRaw = Num.toLatin(document.getElementById('reAllocFromAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const toAmountRaw = Num.toLatin(document.getElementById('reAllocToAmount')?.value || '').replace(/[^0-9.\-]/g, '');
            const fromAmount = fromAmountRaw === '' ? null : Number(fromAmountRaw);
            const toAmount = toAmountRaw === '' ? null : Number(toAmountRaw);

            const list = DB.forBuilding('expenses').filter(e => {
              if (!Jalali.isInRange(e.date, fromD, toD)) return false;
              if (grpF !== 'all' && e.groupId !== grpF) return false;
              if (headF !== 'all' && e.headId !== headF) return false;
              if (allocF !== 'all' && (e.allocationMethod || 'equal') !== allocF) return false;
              const isPaid = (Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0)) <= 0;
              if (paidF === 'paid' && !isPaid) return false;
              if (paidF === 'unpaid' && isPaid) return false;
              const amount = Num.fromBaseRial(Number(e.amount || 0));
              if (fromAmount !== null && amount < fromAmount) return false;
              if (toAmount !== null && amount > toAmount) return false;
              const g = DB.state.expenseGroups.find(x => x.id === e.groupId);
              const h = DB.state.expenseHeads.find(x => x.id === e.headId);
              const c = DB.state.contractors.find(x => x.id === e.contractorId);
              const hay = Num.normalizeSearch(`${e.recordCode || ''} ${e.date || ''} ${e.title || ''} ${c?.name || ''} ${g?.code || ''} ${g?.title || ''} ${h?.code || ''} ${h?.title || ''} ${e.amount || ''} ${Num.format(Num.fromBaseRial(Number(e.amount || 0)))}`);
              return !q || hay.includes(q);
            });

            const total = list.reduce((s, e) => s + Number(e.amount || 0), 0);

            document.getElementById('reAllocTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">هزینه‌ای در این بازه یافت نشد.</td></tr>`
              : list.map((e, idx) => {
                  const g = DB.state.expenseGroups.find(x => x.id === e.groupId);
                  const h = DB.state.expenseHeads.find(x => x.id === e.headId);
                  const c = DB.state.contractors.find(x => x.id === e.contractorId);
                  const isPaid = (Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0)) <= 0;
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(e.recordCode || '-')}</span></td>
                      <td>${Num.formatText(e.date)}</td>
                      <td>${UI.esc(g?.title || '-')} / ${UI.esc(h?.title || '-')}</td>
                      <td><strong>${UI.esc(e.title)}</strong></td>
                      <td>${UI.esc(c?.name || 'متفرقه')}</td>
                      <td>${e.allocationMethod==='area'?'متراژ':e.allocationMethod==='residents'?'تعداد ساکنان':e.allocationMethod==='parking'?'تعداد پارکینگ':'مساوی'}</td>
                      <td><strong>${Num.money(e.amount)}</strong></td>
                      <td class="no-print"><button type="button" class="btn btn-teal btn-sm" onclick="Modals.expenseAllocationDetail('${e.id}')">مشاهده تسهیم</button></td>
                    </tr>
                  `;
                }).join('');

            document.getElementById('reAllocTfoot').innerHTML = `
              <tr>
                <td colspan="7">جمع کل هزینه‌های گزارش (${Num.format(list.length)} مورد)</td>
                <td style="color:var(--danger);">${Num.money(total)}</td>
                <td></td>
              </tr>
            `;
          };

          root.innerHTML = UI.pageShell(
            `گزارش تسهیم هزینه‌های ساختمان (${b.name})`,
            'فیلتر هزینه‌ها بر اساس بازه زمانی و گروه هزینه‌ای با قابلیت چاپ و خروجی اکسل',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:12px;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <input type="search" id="reAllocSearch" class="form-control" style="width:320px;max-width:100%;" placeholder="جستجو در مبلغ، پیمانکار، عنوان هزینه، گروه و سرفصل..." oninput="Pages._reAllocRender()" />
                    <select id="reAllocGroupFilter" class="form-control" style="width:220px;max-width:100%;" onchange="Pages._reAllocGroupChanged()" aria-label="فیلتر گروه هزینه">
                      <option value="all">همه گروه‌های هزینه</option>
                      ${DB.state.expenseGroups.map(g => `<option value="${g.id}">${UI.esc(g.title)}</option>`).join('')}
                    </select>
                    <select id="reAllocHeadFilter" class="form-control" style="width:240px;max-width:100%;" onchange="Pages._reAllocRender()" aria-label="فیلتر سرفصل هزینه">
                      <option value="all">همه سرفصل‌های هزینه</option>
                      ${DB.state.expenseHeads.map(h => `<option value="${h.id}" data-group="${h.groupId}">${UI.esc(h.title)}</option>`).join('')}
                    </select>
                    <select id="reAllocMethodFilter" class="form-control" style="width:190px;max-width:100%;" onchange="Pages._reAllocRender()" aria-label="فیلتر روش تسهیم">
                      <option value="all">همه روش‌های تسهیم</option><option value="area">بر اساس متراژ</option><option value="residents">بر اساس تعداد ساکنان</option><option value="parking">بر اساس تعداد پارکینگ</option><option value="equal">مساوی</option>
                    </select>
                    <select id="reAllocPaidFilter" class="form-control" style="width:170px;max-width:100%;" onchange="Pages._reAllocRender()" aria-label="فیلتر وضعیت تسویه">
                      <option value="all">همه وضعیت‌های تسویه</option>
                      <option value="paid">فقط تسویه‌شده</option>
                      <option value="unpaid">فقط تسویه‌نشده</option>
                    </select>
                  </div>
                  <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
                    <div class="journal-date-range">${Jalali.renderRangeFilter('reAlloc', 'Pages._reAllocRender')}</div>
                    <div class="journal-amount-range" style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px 12px;">
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;">
                        <label for="reAllocFromAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">از مبلغ</label>
                        <input type="text" inputmode="decimal" id="reAllocFromAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداقل مبلغ" oninput="Pages._reAllocRender()" />
                      </div>
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;">
                        <label for="reAllocToAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">تا مبلغ</label>
                        <input type="text" inputmode="decimal" id="reAllocToAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداکثر مبلغ" oninput="Pages._reAllocRender()" />
                      </div>
                      <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('reAllocFromAmount').value='';document.getElementById('reAllocToAmount').value='';Pages._reAllocRender();">پاک کردن فیلتر مبلغ</button>
                    </div>
                  </div>
                  <style>
                    .journal-date-range .date-range-bar{padding:6px 9px;gap:7px;width:max-content;max-width:100%;}
                    .journal-date-range .date-range-item{min-width:118px;}
                    .journal-date-range .date-range-item .form-control{max-width:135px;}
                    @media(max-width:650px){.journal-date-range .date-range-bar{width:100%;}}
                  </style>
                </div>
                <button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('گزارش تسهیم هزینه‌ها')">🖨️ چاپ / PDF</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شماره سند</th>
                      <th>تاریخ</th>
                      <th>گروه و سرفصل</th>
                      <th>عنوان هزینه</th>
                      <th>پیمانکار</th>
                      <th>روش تسهیم</th>
                      <th>مبلغ</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="reAllocTbody"></tbody>
                  <tfoot id="reAllocTfoot"></tfoot>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('reAlloc', renderTable);
          this._reAllocRender = renderTable;
          this._reAllocGroupChanged = () => {
            const groupId = document.getElementById('reAllocGroupFilter')?.value || 'all';
            const headSelect = document.getElementById('reAllocHeadFilter');
            if (headSelect) {
              const heads = DB.state.expenseHeads.filter(h => groupId === 'all' || h.groupId === groupId);
              headSelect.innerHTML = `<option value="all">${groupId === 'all' ? 'همه سرفصل‌های هزینه' : 'همه سرفصل‌های این گروه'}</option>` + heads.map(h => `<option value="${h.id}">${Num.formatText(h.code)} - ${UI.esc(h.title)}</option>`).join('');
              headSelect.value = 'all';
            }
            renderTable();
          };
          renderTable();
        },

        reportReceipts() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const fromD = document.getElementById('reRecFromDate')?.value || '';
            const toD = document.getElementById('reRecToDate')?.value || '';
            const q = Num.normalizeSearch(document.getElementById('reRecSearch')?.value || '');
            const unitF = document.getElementById('reRecUnitFilter')?.value || 'all';
            const fromAmountInput = document.getElementById('reRecFromAmount')?.value || '';
            const toAmountInput = document.getElementById('reRecToAmount')?.value || '';
            const fromAmount = String(fromAmountInput).trim() ? Num.toBaseRial(fromAmountInput) : null;
            const toAmount = String(toAmountInput).trim() ? Num.toBaseRial(toAmountInput) : null;
            const list = DB.forBuilding('receipts').filter(r => {
              if (!Jalali.isInRange(r.date, fromD, toD)) return false;
              const amountBase = Number(r.amount || 0);
              if (fromAmount !== null && amountBase < fromAmount) return false;
              if (toAmount !== null && amountBase > toAmount) return false;
              if (unitF === 'unit' && r.payerType !== 'unit') return false;
              if (unitF === 'contractor' && r.payerType !== 'contractor') return false;
              if (unitF === 'misc' && r.payerType !== 'misc') return false;
              if (unitF !== 'all' && unitF !== 'unit' && unitF !== 'contractor' && unitF !== 'misc' && r.unitId !== unitF) return false;
              const u = DB.state.units.find(x => x.id === r.unitId);
              const owner = u ? DB.state.persons.find(x => x.id === u.ownerId) : null;
              const tenant = u ? DB.state.persons.find(x => x.id === u.tenantId) : null;
              const c = DB.state.contractors.find(x => x.id === r.contractorId);
              const hay = Num.normalizeSearch(`${r.recordCode || r.voucherNo || ''} ${r.date || ''} ${r.desc || ''} ${r.method || ''} ${u?.unitNumber || ''} ${owner?.fullName || ''} ${tenant?.fullName || ''} ${c?.name || ''} ${r.amount || ''}`);
              return !q || hay.includes(q);
            }).sort((a,z) => Jalali.compare(z.date, a.date));
            const total = list.reduce((s, r) => s + Number(r.amount || 0), 0);

            document.getElementById('reRecTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">دریافتی ثبت نشده است.</td></tr>`
              : list.map((r, idx) => {
                  const u = DB.state.units.find(x => x.id === r.unitId);
                  const c = DB.state.contractors.find(x => x.id === r.contractorId);
                  const a = DB.state.accounts.find(x => x.id === r.accountId);
                  const payerTxt = r.payerType === 'contractor' && c
                    ? `پیمانکار: ${c.name}`
                    : (u ? `واحد ${Num.formatText(u.unitNumber)}` : 'درآمد متفرقه');
                  const hasAttachments = Array.isArray(r.attachments) && r.attachments.length > 0;
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td>${Num.formatText(r.date)}</td>
                      <td><span class="rec-code-badge">${UI.esc(r.recordCode || r.voucherNo || '-')}</span></td>
                      <td>${UI.esc(payerTxt)}</td>
                      <td>${UI.esc(r.method || '-')}</td>
                      <td>${UI.esc(a?.name || '-')}</td>
                      <td>${hasAttachments ? '<span class="badge-pill badge-success">دارد</span>' : '<span class="badge-pill badge-neutral">بدون پیوست</span>'}</td>
                      <td style="color:var(--success);font-weight:700;">${Num.money(r.amount)}</td>
                      <td class="no-print"><button type="button" class="btn btn-teal btn-sm" onclick="Modals.receiptDetail('${r.id}')">مشاهده سند</button></td>
                    </tr>
                  `;
                }).join('');

            document.getElementById('reRecTfoot').innerHTML = `
              <tr>
                <td colspan="7">جمع کل دریافت‌ها (${Num.format(list.length)} سند)</td>
                <td style="color:var(--success);">${Num.money(total)}</td>
                <td></td>
              </tr>
            `;
          };

          root.innerHTML = UI.pageShell(
            `گزارش درآمدها و دریافت‌ها (${b.name})`,
            'گزارش کلیه مبالغ دریافتی از واحدها، پیمانکاران و درآمدهای متفرقه ساختمان',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div class="toolbar-filters" style="display:flex;gap:8px;flex-wrap:wrap;">
                    <input type="search" id="reRecSearch" class="form-control" style="width:320px;max-width:100%;" placeholder="جستجو در پرداخت‌کننده، واحد، شماره سند و شرح..." oninput="Pages._reRecRender()" />
                    <select id="reRecUnitFilter" class="form-control" style="width:240px;max-width:100%;" onchange="Pages._reRecRender()" aria-label="فیلتر واحد یا نوع درآمد">
                      <option value="all">همه واحدها و درآمدها</option>
                      <option value="unit">فقط دریافتی‌های واحدها</option>
                      <option value="contractor">دریافتی‌های پیمانکاران</option>
                      <option value="misc">درآمدهای متفرقه</option>
                      ${DB.forBuilding('units').map(u => `<option value="${u.id}">واحد ${Num.formatText(u.unitNumber)}</option>`).join('')}
                    </select>
                  </div>
                  <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
                    <div class="journal-date-range">${Jalali.renderRangeFilter('reRec', 'Pages._reRecRender')}</div>
                    <div class="journal-amount-range" style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px 12px;">
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="reRecFromAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">از مبلغ</label><input type="text" inputmode="decimal" id="reRecFromAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداقل مبلغ" oninput="Pages._reRecRender()" /></div>
                      <div style="display:flex;flex-direction:column;gap:3px;min-width:125px;"><label for="reRecToAmount" style="font-size:11px;font-weight:700;color:var(--text-muted);">تا مبلغ</label><input type="text" inputmode="decimal" id="reRecToAmount" class="form-control amount-range-input" style="max-width:165px;" placeholder="حداکثر مبلغ" oninput="Pages._reRecRender()" /></div>
                      <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('reRecFromAmount').value='';document.getElementById('reRecToAmount').value='';Pages._reRecRender();">پاک کردن فیلتر مبلغ</button>
                    </div>
                  </div>
                </div>
                <button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('گزارش درآمدها و دریافت‌ها')">🖨️ چاپ / PDF</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>تاریخ</th>
                      <th>شماره سند</th>
                      <th>پرداخت‌کننده</th>
                      <th>روش</th>
                      <th>حساب مقصد</th>
                      <th>ضمائم</th>
                      <th>مبلغ دریافتی</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="reRecTbody"></tbody>
                  <tfoot id="reRecTfoot"></tfoot>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('reRec', renderTable);
          this._reRecRender = renderTable;
          renderTable();
        },

        reportCharges() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const fromD = document.getElementById('reChgFromDate')?.value || '';
            const toD = document.getElementById('reChgToDate')?.value || '';
            const q = Num.normalizeSearch(document.getElementById('reChgSearch')?.value || '');
            const statusF = document.getElementById('reChgStatusFilter')?.value || 'all';

            const rawRows = DB.forBuilding('units').map(u => {
              const owner = DB.state.persons.find(p => p.id === u.ownerId);
              const tenant = DB.state.persons.find(p => p.id === u.tenantId);
              const l = FinanceEngine.getUnitLedger(u.id);
              const fRows = (fromD || toD) ? l.rows.filter(r => !r.isOpening && Jalali.isInRange(r.date, fromD, toD)) : l.rows;
              let gross = 0, disc = 0, paid = 0, run = 0;
              fRows.forEach(r => {
                if (r.type === 'صدور شارژ') gross += r.debit;
                if (r.type === 'تخفیف / تعدیل') disc += r.credit;
                if (r.type === 'دریافت وجه') paid += r.credit;
                run += (r.debit - r.credit);
              });
              const net = Math.max(0, gross - disc);
              const rate = net > 0 ? Math.min(100, Math.round((paid / net) * 100)) : 100;
              return { u, owner, tenant, gross, disc, net, paid, bal: run, rate };
            }).filter(item => {
              if (statusF === 'debtor' && item.bal <= 0) return false;
              if (statusF === 'creditor' && item.bal >= 0) return false;
              if (statusF === 'settled' && item.bal !== 0) return false;
              const hay = Num.normalizeSearch(`${item.u.unitNumber || ''} ${item.owner?.fullName || ''} ${item.tenant?.fullName || ''}`);
              return !q || hay.includes(q);
            });

            let sGross = 0, sDisc = 0, sNet = 0, sPaid = 0, sBal = 0;

            document.getElementById('reChgTbody').innerHTML = rawRows.length === 0
              ? `<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-muted);">واحدی در این ساختمان ثبت نشده است.</td></tr>`
              : rawRows.map((item, idx) => {
                  sGross += item.gross;
                  sDisc += item.disc;
                  sNet += item.net;
                  sPaid += item.paid;
                  sBal += item.bal;

                  let balHtml = `<span class="amt-settled-green">تسویه</span>`;
                  if (item.bal > 0) balHtml = `<span style="color:var(--text);">${Num.money(item.bal)} (بدهکار)</span>`;
                  else if (item.bal < 0) balHtml = `<span style="color:var(--danger);">${Num.money(item.bal)} (بستانکار)</span>`;

                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><strong>واحد ${Num.formatText(item.u.unitNumber)}</strong></td>
                      <td>${UI.esc(item.owner?.fullName || '-')}</td>
                      <td>${item.tenant ? UI.esc(item.tenant.fullName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                      <td>${Num.money(item.gross)}</td>
                      <td>${Num.money(item.disc)}</td>
                      <td>${Num.money(item.net)}</td>
                      <td style="color:var(--success);font-weight:700;">${Num.money(item.paid)}</td>
                      <td>${balHtml}</td>
                      <td><span class="badge-pill ${item.rate >= 100 ? 'badge-success' : (item.rate >= 50 ? 'badge-warning' : 'badge-danger')}">${Num.format(item.rate)}٪</span></td>
                    </tr>
                  `;
                }).join('');

            const totalRate = sNet > 0 ? Math.min(100, Math.round((sPaid / sNet) * 100)) : 100;
            const totalBalHtml = sBal > 0
              ? `<span style="color:var(--text);">${Num.money(sBal)} (بدهکار)</span>`
              : (sBal < 0
                  ? `<span style="color:var(--danger);">${Num.money(sBal)} (بستانکار)</span>`
                  : `<span class="amt-settled-green">تسویه</span>`);

            document.getElementById('reChgTfoot').innerHTML = `
              <tr>
                <td colspan="4">جمع کل (${Num.format(rawRows.length)} واحد)</td>
                <td>${Num.money(sGross)}</td>
                <td>${Num.money(sDisc)}</td>
                <td>${Num.money(sNet)}</td>
                <td style="color:var(--success);">${Num.money(sPaid)}</td>
                <td>${totalBalHtml}</td>
                <td>${Num.format(totalRate)}٪</td>
              </tr>
            `;

            // محاسبه و نمایش گزارش تفکیکی وضعیت خوش‌حسابی واحدها در پایین جدول اصلی (اصلاح شماره ۹)
            this._renderPunctualitySection(b.id, fromD, toD);
          };

          root.innerHTML = UI.pageShell(
            `گزارش وصول شارژ و تفکیک خوش‌حسابی (${b.name})`,
            'مقایسه شارژ صادرشده خالص، مبالغ وصول‌شده، درصد تحقق و دسته‌بندی خوش‌حسابی واحدها',
            `
              <div class="toolbar-bar" style="align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-width:0;">
                  <div class="toolbar-filters" style="display:flex;gap:8px;flex-wrap:wrap;">
                    <input type="search" id="reChgSearch" class="form-control" style="width:290px;max-width:100%;" placeholder="جستجو نام مالک، مستأجر یا شماره واحد..." oninput="Pages._reChgRender()" />
                    <select id="reChgStatusFilter" class="form-control" style="width:220px;max-width:100%;" onchange="Pages._reChgRender()" aria-label="فیلتر وضعیت مالی واحد">
                      <option value="all">همه وضعیت‌ها</option>
                      <option value="debtor">فقط واحدهای بدهکار</option>
                      <option value="creditor">فقط واحدهای بستانکار</option>
                      <option value="settled">فقط واحدهای تسویه‌شده</option>
                    </select>
                  </div>
                  ${Jalali.renderRangeFilter('reChg', 'Pages._reChgRender')}
                </div>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="ExportUtil.exportCSV('charge-collection', ['ردیف','واحد','مالک/مستأجر','شارژ ناخالص','تخفیف','شارژ خالص','وصول‌شده','مانده','درصد وصول'], document.getElementById('reChgTbody'))">خروجی CSV</button>
                  <button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('گزارش وصول شارژ ساختمان')">🖨️ چاپ / PDF</button>
                </div>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>واحد</th>
                      <th>مالک</th>
                      <th>مستأجر</th>
                      <th>شارژ ناخالص</th>
                      <th>تخفیف</th>
                      <th>شارژ خالص</th>
                      <th>وصول‌شده</th>
                      <th>مانده</th>
                      <th>درصد وصول</th>
                    </tr>
                  </thead>
                  <tbody id="reChgTbody"></tbody>
                  <tfoot id="reChgTfoot"></tfoot>
                </table>
              </div>

              <div id="punctualityReportSection" style="margin-top:20px;"></div>
            `
          );
          Jalali.bindRangeEvents('reChg', renderTable);
          this._reChgRender = renderTable;
          renderTable();
        },

        _renderPunctualitySection(buildingId, fromD, toD) {
          const cont = document.getElementById('punctualityReportSection');
          if (!cont) return;

          const units = DB.forBuilding('units', buildingId);
          const allCharges = DB.forBuilding('charges', buildingId)
            .filter(c => (!fromD && !toD) || Jalali.isInRange(c.issueDate, fromD, toD));
          const allDiscounts = DB.forBuilding('discounts', buildingId)
            .filter(d => (!fromD && !toD) || Jalali.isInRange(d.date, fromD, toD));
          const allReceipts = DB.forBuilding('receipts', buildingId)
            .filter(r => (!fromD && !toD) || Jalali.isInRange(r.date, fromD, toD));

          const onTimeUnits = [];
          const lateUnits = [];
          const debtorUnits = [];

          units.forEach(u => {
            const owner = DB.state.persons.find(p => p.id === u.ownerId);
            const tenant = DB.state.persons.find(p => p.id === u.tenantId);
            const personLabel = { ownerName: owner?.fullName || '-', tenantName: tenant?.fullName || '' };

            const uCharges = allCharges.filter(c => c.unitId === u.id);
            const uDiscounts = allDiscounts.filter(d => d.unitId === u.id);
            const uReceipts = allReceipts
              .filter(r => r.unitId === u.id)
              .slice()
              .sort((a, z) => Jalali.compare(a.date, z.date));

            const gross = uCharges.reduce((s, c) => s + Number(c.amount || 0), 0);
            const disc = uDiscounts.reduce((s, d) => s + Number(d.discountAmount || 0), 0);
            const netDue = Math.max(0, gross - disc);
            const totalPaid = uReceipts.reduce((s, r) => s + Number(r.amount || 0), 0);

            // تعیین آخرین تاریخ سررسید دوره مورد گزارش
            let dueDate = '';
            uCharges.forEach(c => {
              const dStr = Jalali.normalize(c.dueDate || c.issueDate || '');
              if (dStr && (!dueDate || Jalali.compare(dStr, dueDate) > 0)) {
                dueDate = dStr;
              }
            });

            const remainingDebt = Math.max(0, netDue - totalPaid);

            if (remainingDebt > 0) {
              // گروه سوم: واحدهای بدهکار (پرداخت نکرده یا پرداخت جزئی داشته و هنوز بدهکار است)
              debtorUnits.push({
                u,
                personLabel,
                netDue,
                totalPaid,
                remainingDebt,
                dueDate: dueDate || '-'
              });
            } else if (netDue > 0) {
              // تعیین تاریخ دقیق تسویه کامل (زمانی که جمع پرداختی‌ها به کل مبلغ خالص شارژ رسیده است)
              let cumPaid = 0;
              let fullSettleDate = '';
              for (const r of uReceipts) {
                cumPaid += Number(r.amount || 0);
                if (cumPaid >= netDue) {
                  fullSettleDate = Jalali.normalize(r.date);
                  break;
                }
              }
              if (!fullSettleDate && uReceipts.length > 0) {
                fullSettleDate = Jalali.normalize(uReceipts[uReceipts.length - 1].date);
              }
              if (!fullSettleDate) {
                fullSettleDate = dueDate || Jalali.todayStr();
              }

              const delayDays = dueDate ? Jalali.diffDays(dueDate, fullSettleDate) : 0;

              if (delayDays > 0) {
                // گروه دوم: واحدهای دارای تأخیر در پرداخت (تسویه کامل پس از سررسید)
                lateUnits.push({
                  u,
                  personLabel,
                  dueDate: dueDate || '-',
                  fullSettleDate,
                  delayDays
                });
              } else {
                // گروه اول: واحدهای خوش‌حساب (تسویه کامل قبل از سررسید یا حداکثر در روز سررسید)
                onTimeUnits.push({
                  u,
                  personLabel,
                  dueDate: dueDate || '-',
                  fullSettleDate
                });
              }
            }
          });

          // مرتب‌سازی واحدهای بدهکار از بیشترین بدهی به کمترین بدهی
          debtorUnits.sort((a, z) => z.remainingDebt - a.remainingDebt);

          cont.innerHTML = `
            <div class="card" style="margin-bottom:14px;">
              <h3 style="font-size:15.5px;font-weight:800;margin-bottom:4px;">گزارش تفکیکی وضعیت خوش‌حسابی واحدها در دوره گزارش</h3>
              <p style="font-size:12px;color:var(--text-muted);margin-bottom:14px;">تفکیک واحدها بر اساس تاریخ سررسید شارژ و تاریخ واقعی تسویه کامل (هر واحد در یک گروه قرار می‌گیرد)</p>

              <div style="display:grid;grid-template-columns:1fr;gap:14px;">
                <!-- گروه اول: واحدهای خوش‌حساب -->
                <div style="border:1px solid rgba(30,158,99,0.35);border-radius:10px;padding:12px;background:var(--bg-subtle);">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <strong style="color:var(--success);font-size:14px;">۱. واحدهای خوش‌حساب (تسویه کامل تا روز سررسید)</strong>
                    <span class="badge-pill badge-success">${Num.format(onTimeUnits.length)} واحد</span>
                  </div>
                  <div class="table-wrap">
                    <table style="min-width:0;">
                      <thead>
                        <tr>
                          <th>ردیف</th>
                          <th>واحد</th>
                          <th>مالک</th>
                      <th>مستأجر</th>
                          <th>تاریخ سررسید</th>
                          <th>تاریخ تسویه کامل</th>
                          <th>وضعیت پرداخت</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${onTimeUnits.length === 0
                          ? `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">واحدی در این گروه قرار ندارد.</td></tr>`
                          : onTimeUnits.map((it, idx) => `
                              <tr>
                                <td>${Num.format(idx + 1)}</td>
                                <td><strong>واحد ${Num.formatText(it.u.unitNumber)}</strong></td>
                                <td>${UI.esc(it.personLabel.ownerName)}</td>
                                <td>${it.personLabel.tenantName ? UI.esc(it.personLabel.tenantName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                                <td>${Num.formatText(it.dueDate)}</td>
                                <td>${Num.formatText(it.fullSettleDate)}</td>
                                <td><span class="badge-pill badge-success">خوش‌حساب (تسویه به‌موقع)</span></td>
                              </tr>
                            `).join('')
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- گروه دوم: واحدهای دارای تأخیر در پرداخت -->
                <div style="border:1px solid rgba(229,165,26,0.45);border-radius:10px;padding:12px;background:var(--bg-subtle);">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <strong style="color:#B47B08;font-size:14px;">۲. واحدهای دارای تأخیر در پرداخت (تسویه کامل پس از تاریخ سررسید)</strong>
                    <span class="badge-pill badge-warning">${Num.format(lateUnits.length)} واحد</span>
                  </div>
                  <div class="table-wrap">
                    <table style="min-width:0;">
                      <thead>
                        <tr>
                          <th>ردیف</th>
                          <th>واحد</th>
                          <th>مالک</th>
                      <th>مستأجر</th>
                          <th>تاریخ سررسید</th>
                          <th>تاریخ تسویه</th>
                          <th>میزان تأخیر (روز)</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${lateUnits.length === 0
                          ? `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">واحدی در این گروه قرار ندارد.</td></tr>`
                          : lateUnits.map((it, idx) => `
                              <tr>
                                <td>${Num.format(idx + 1)}</td>
                                <td><strong>واحد ${Num.formatText(it.u.unitNumber)}</strong></td>
                                <td>${UI.esc(it.personLabel.ownerName)}</td>
                                <td>${it.personLabel.tenantName ? UI.esc(it.personLabel.tenantName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                                <td>${Num.formatText(it.dueDate)}</td>
                                <td>${Num.formatText(it.fullSettleDate)}</td>
                                <td><span class="badge-pill badge-warning">${Num.format(it.delayDays)} روز تأخیر</span></td>
                              </tr>
                            `).join('')
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- گروه سوم: واحدهای بدهکار -->
                <div style="border:1px solid rgba(217,83,79,0.4);border-radius:10px;padding:12px;background:var(--bg-subtle);">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <strong style="color:var(--danger);font-size:14px;">۳. واحدهای بدهکار (مرتب‌شده از بیشترین بدهی به کمترین بدهی)</strong>
                    <span class="badge-pill badge-danger">${Num.format(debtorUnits.length)} واحد</span>
                  </div>
                  <div class="table-wrap">
                    <table style="min-width:0;">
                      <thead>
                        <tr>
                          <th>ردیف</th>
                          <th>واحد</th>
                          <th>مالک</th>
                      <th>مستأجر</th>
                          <th>شارژ دوره</th>
                          <th>پرداخت‌شده تاکنون</th>
                          <th>مبلغ بدهی باقی‌مانده</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${debtorUnits.length === 0
                          ? `<tr><td colspan="6" style="text-align:center;color:var(--success);font-weight:700;">هیچ واحد بدهکاری در این دوره وجود ندارد.</td></tr>`
                          : debtorUnits.map((it, idx) => `
                              <tr>
                                <td>${Num.format(idx + 1)}</td>
                                <td><strong>واحد ${Num.formatText(it.u.unitNumber)}</strong></td>
                                <td>${UI.esc(it.personLabel.ownerName)}</td>
                                <td>${it.personLabel.tenantName ? UI.esc(it.personLabel.tenantName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                                <td>${Num.money(it.netDue)}</td>
                                <td>${Num.money(it.totalPaid)}</td>
                                <td><span class="amt-debtor-black">${Num.money(it.remainingDebt)}</span></td>
                              </tr>
                            `).join('')
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          `;
        },

        reportAudit() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const actF = document.getElementById('audActFilter')?.value || 'all';
            const colF = document.getElementById('audColFilter')?.value || 'all';
            const fromD = document.getElementById('audFromDate')?.value || '';
            const toD = document.getElementById('audToDate')?.value || '';
            const q = Num.normalizeSearch(document.getElementById('audSearch')?.value || '');

            const logs = (DB.state.auditLogs || [])
              .filter(lg => !lg.buildingId || lg.buildingId === b.id)
              .filter(lg => {
                if (actF !== 'all' && lg.actionType !== actF) return false;
                if (colF !== 'all' && lg.collection !== colF) return false;
                if (!Jalali.isInRange(lg.modDate, fromD, toD)) return false;
                const hay = Num.normalizeSearch(`${lg.recordCode} ${lg.docTypeLabel} ${lg.desc}`);
                return !q || hay.includes(q);
              })
              .slice()
              .sort((a, z) => (z.ts || 0) - (a.ts || 0));

            document.getElementById('audTbody').innerHTML = logs.length === 0
              ? `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">سابقه‌ای در دفتر اصلاحات مطابق فیلتر یافت نشد.</td></tr>`
              : logs.map((lg, idx) => {
                  const badgeCls = lg.actionType === 'حذف' ? 'badge-danger' : 'badge-warning';
                  const hasDetails = Array.isArray(lg.changes) && lg.changes.length > 0;
                  let changesHtml = '-';
                  if (hasDetails) {
                    changesHtml = lg.changes.map(ch => `
                      <div style="font-size:11.5px;margin-bottom:4px;padding:3px 7px;background:var(--bg-subtle);border-radius:6px;border:1px solid var(--border-color);">
                        <strong>${UI.esc(ch.field)}:</strong>
                        <span style="color:var(--danger);text-decoration:line-through;margin:0 4px;">${UI.esc(ch.before)}</span>
                        ←
                        <span style="color:var(--success);font-weight:700;margin-right:4px;">${UI.esc(ch.after)}</span>
                      </div>
                    `).join('');
                  }
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="badge-pill ${badgeCls}">${UI.esc(lg.actionType)}</span></td>
                      <td>${UI.esc(lg.docTypeLabel)}</td>
                      <td><span class="rec-code-badge">${UI.esc(lg.recordCode)}</span></td>
                      <td>${Num.formatText(lg.docDate || '-')}</td>
                      <td>${Num.formatText(lg.modDate)} — ${Num.formatText(lg.modTime)}</td>
                      <td>${UI.esc(lg.desc)}</td>
                      <td>${changesHtml}</td>
                      <td class="no-print">
                        <button type="button" class="btn btn-outline btn-sm" onclick="Modals.auditDetail('${lg.id}')">جزئیات کامل</button>
                      </td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            `دفتر اصلاحات و تغییرات اسناد (${b.name})`,
            'ثبت خودکار و غیرقابل تغییر کلیه ویرایش‌ها و حذف‌های انجام‌شده با نمایش دقیق مقادیر قبل و بعد از تغییر',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters">
                  <input type="text" id="audSearch" class="form-control" style="max-width:190px;" placeholder="جستجو کد سند یا شرح..." oninput="Pages._audRender()" />
                  <select id="audActFilter" class="form-control" style="max-width:140px;" onchange="Pages._audRender()">
                    <option value="all">همه عملیات</option>
                    <option value="ویرایش">فقط ویرایش‌ها</option>
                    <option value="حذف">فقط حذف‌ها</option>
                  </select>
                  <select id="audColFilter" class="form-control" style="max-width:170px;" onchange="Pages._audRender()">
                    <option value="all">همه انواع رکورد</option>
                    ${Object.entries(RECORD_PREFIX_MAP).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
                  </select>
                  ${Jalali.renderRangeFilter('aud', 'Pages._audRender')}
                </div>
                <button type="button" class="btn btn-primary btn-sm" onclick="UI.printCurrentPage('دفتر اصلاحات و تغییرات اسناد')">🖨️ چاپ / PDF</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>نوع عملیات</th>
                      <th>بخش / نوع سند</th>
                      <th>کد سند</th>
                      <th>تاریخ سند</th>
                      <th>تاریخ و ساعت اصلاح</th>
                      <th>شرح خلاصه</th>
                      <th>جزئیات تغییرات (قبل ← بعد)</th>
                      <th class="no-print">مشاهده</th>
                    </tr>
                  </thead>
                  <tbody id="audTbody"></tbody>
                </table>
              </div>
            `
          );
          Jalali.bindRangeEvents('aud', renderTable);
          this._audRender = renderTable;
          renderTable();
        },

        aiForecast() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          if (!DB.state.forecastAssumptions) DB.state.forecastAssumptions = {};
          const savedCfg = DB.state.forecastAssumptions[b.id] || {
            monthsWindow: 3,
            inflationPct: 10,
            reservePct: 5,
            specialCostsAmount: 0,
            method: 'equal'
          };

          const bUnits = DB.forBuilding('units').filter(u => u.active !== false);
          const bExpenses = DB.forBuilding('expenses');
          const bCharges = DB.forBuilding('charges');
          const today = Jalali.todayStr();
          const tp = Jalali.todayParts();

          // استخراج خودکار داده‌های واقعی هزینه‌ها و سوابق شارژ ساختمان (اصلاح شماره ۱۶)
          const calcForecast = () => {
            const monthsWin = Math.max(1, parseInt(document.getElementById('aiMonthsWin')?.value || savedCfg.monthsWindow || 3, 10));
            const inflationPct = Math.max(0, Num.parseAmount(document.getElementById('aiInflationPct')?.value ?? savedCfg.inflationPct));
            const reservePct = Math.max(0, Num.parseAmount(document.getElementById('aiReservePct')?.value ?? savedCfg.reservePct));
            const specialInput = document.getElementById('aiSpecialCostsAmount');
            const specialCostsAmount = Math.max(0, Num.parseAmount(specialInput?.value ?? 0));
            const method = document.getElementById('aiMethod')?.value || savedCfg.method || 'equal';

            DB.state.forecastAssumptions[b.id] = { monthsWindow: monthsWin, inflationPct, reservePct, specialCostsAmount: 0, method };
            DB.save();

            const fromDate = Jalali.addDays(today, -(monthsWin * 30));
            const recentExps = bExpenses.filter(e => Jalali.isInRange(e.date, fromDate, today));
            const totalRecentExp = recentExps.reduce((s, e) => s + Number(e.amount || 0), 0);

            // تفکیک هزینه‌های جاری از غیرجاری (سرمایه‌ای)
            let currentExpSum = 0;
            let nonCurrentExpSum = 0;
            recentExps.forEach(e => {
              const grp = DB.state.expenseGroups.find(g => g.id === e.groupId);
              const gCode = parseInt(Num.toLatin(grp?.code || '100'), 10);
              if (gCode >= 300 && gCode < 330) nonCurrentExpSum += Number(e.amount || 0);
              else currentExpSum += Number(e.amount || 0);
            });

            // میانگین شارژ صادرشده در ماه‌های اخیر جهت مقایسه
            const recentCharges = bCharges.filter(c => Jalali.isInRange(c.issueDate, fromDate, today));
            const totalRecentCharge = recentCharges.reduce((s, c) => s + Number(c.amount || 0), 0);
            const avgMonthlyCharge = monthsWin > 0 ? Math.round(totalRecentCharge / monthsWin) : 0;

            const avgMonthlyExp = monthsWin > 0 ? Math.round(totalRecentExp / monthsWin) : 0;
            const avgMonthlyCurrentExp = monthsWin > 0 ? Math.round(currentExpSum / monthsWin) : 0;

            // مبنای پیش‌بینی: میانگین هزینه ماهانه استخراج‌شده از سیستم (و در صورت نبود هزینه، میانگین شارژ ماهانه)
            const baseMonthly = avgMonthlyExp > 0 ? avgMonthlyExp : avgMonthlyCharge;
            const inflationAmount = Math.round(baseMonthly * (inflationPct / 100));
            const reserveAmount = Math.round(baseMonthly * (reservePct / 100));
            const suggestedTotal = baseMonthly + inflationAmount + reserveAmount + specialCostsAmount;

            const dist = Actions.calculateDistribution(bUnits, method, suggestedTotal);

            this._lastForecastResult = {
              monthsWin,
              inflationPct,
              reservePct,
              specialCostsAmount,
              method,
              totalRecentExp,
              currentExpSum,
              nonCurrentExpSum,
              avgMonthlyExp,
              avgMonthlyCharge,
              baseMonthly,
              inflationAmount,
              reserveAmount,
              suggestedTotal,
              dist
            };

            const resBox = document.getElementById('aiForecastResult');
            if (!resBox) return;

            resBox.innerHTML = `
              <div class="kpi-grid-4" style="margin-bottom:14px;">
                <div class="kpi-card">
                  <div class="kpi-title">میانگین هزینه ماهانه استخراج‌شده</div>
                  <div class="kpi-value">${Num.money(avgMonthlyExp)}</div>
                  <div class="kpi-sub">جمع ${Num.format(monthsWin)} ماه اخیر: ${Num.money(totalRecentExp)} (${Num.format(recentExps.length)} فاکتور)</div>
                </div>
                <div class="kpi-card navy">
                  <div class="kpi-title">تفکیک جاری و سرمایه‌ای بازه</div>
                  <div class="kpi-value" style="font-size:15px;">جاری: ${Num.money(currentExpSum)}</div>
                  <div class="kpi-sub">غیرجاری / سرمایه‌ای: ${Num.money(nonCurrentExpSum)} | میانگین شارژ قبلی: ${Num.money(avgMonthlyCharge)}</div>
                </div>
                <div class="kpi-card gold">
                  <div class="kpi-title">تعدیل تورم + احتیاطی + هزینه‌های خاص</div>
                  <div class="kpi-value">${Num.money(inflationAmount + reserveAmount + specialCostsAmount)}</div>
                  <div class="kpi-sub">تورم: ${Num.money(inflationAmount)} | صندوق احتیاط: ${Num.money(reserveAmount)} | هزینه خاص: ${Num.money(specialCostsAmount)}</div>
                </div>
                <div class="kpi-card success">
                  <div class="kpi-title">شارژ کل پیشنهادی دوره آینده</div>
                  <div class="kpi-value" style="color:var(--success);">${Num.money(suggestedTotal)}</div>
                  <div class="kpi-sub">تسهیم بین ${Num.format(bUnits.length)} واحد فعال</div>
                </div>
              </div>

              <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
                  <h3 style="font-size:15px;font-weight:800;">جدول سهم پیشنهادی شارژ هر واحد</h3>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-teal btn-sm" onclick="Pages._applyForecastToIssue()">انتقال به فرم صدور شارژ ←</button>
                  </div>
                </div>
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ردیف</th>
                        <th>واحد</th>
                        <th>مالک</th>
                      <th>مستأجر</th>
                        <th>متراژ</th>
                        <th>ساکنان</th>
                        <th>پارکینگ</th>
                        <th>سهم پیشنهادی شارژ</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${dist.length === 0
                        ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);">واحد فعالی برای محاسبه سهم وجود ندارد یا تعداد پارکینگ واحدها برای روش انتخابی ثبت نشده است.</td></tr>`
                        : dist.map((item, idx) => {
                            const owner = DB.state.persons.find(p => p.id === item.unit.ownerId);
                            const tenant = DB.state.persons.find(p => p.id === item.unit.tenantId);
                            return `
                              <tr>
                                <td>${Num.format(idx + 1)}</td>
                                <td><strong>واحد ${Num.formatText(item.unit.unitNumber)}</strong></td>
                                <td>${UI.esc(owner?.fullName || '-')}</td>
                                <td>${tenant ? UI.esc(tenant.fullName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                                <td>${Num.format(item.unit.area)} متر</td>
                                <td>${Num.format(item.unit.residentsCount || 1)} نفر</td>
                                <td>${Num.format(item.unit.parkingCount || 0)}</td>
                                <td><strong style="color:var(--teal-dark);">${Num.money(item.amount)}</strong></td>
                              </tr>
                            `;
                          }).join('')
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            `;
          };

          root.innerHTML = UI.pageShell(
            `پیش‌بینی و پیشنهاد هوشمند شارژ (${b.name})`,
            'استخراج خودکار میانگین هزینه‌ها و سوابق واقعی ساختمان و محاسبه شارژ پیشنهادی بر اساس نرخ تورم و ضریب احتیاطی',
            `
              <div style="display:flex;justify-content:flex-start;margin-bottom:12px;">
                <button type="button" class="btn btn-primary" onclick="Pages._printForecastReport('${b.id}')">🖨️ چاپ گزارش پیش‌بینی</button>
              </div>
              <div class="card" style="margin-bottom:14px;">
                <div class="form-grid" style="grid-template-columns:minmax(150px,1.15fr) repeat(3,minmax(110px,.8fr)) minmax(155px,1.15fr);">
                  <div class="form-group">
                    <label>بازه بررسی سوابق هزینه</label>
                    <select id="aiMonthsWin" class="form-control" onchange="Pages._aiCalc()">
                      <option value="1" ${savedCfg.monthsWindow === 1 ? 'selected' : ''}>۱ ماه اخیر</option>
                      <option value="2" ${savedCfg.monthsWindow === 2 ? 'selected' : ''}>۲ ماه اخیر</option>
                      <option value="3" ${savedCfg.monthsWindow === 3 ? 'selected' : ''}>۳ ماه اخیر</option>
                      <option value="6" ${savedCfg.monthsWindow === 6 ? 'selected' : ''}>۶ ماه اخیر</option>
                      <option value="9" ${savedCfg.monthsWindow === 9 ? 'selected' : ''}>۹ ماه اخیر</option>
                      <option value="12" ${savedCfg.monthsWindow === 12 ? 'selected' : ''}>۱۲ ماه اخیر</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label>نرخ / درصد تورم پیش‌بینی (٪)</label>
                    <input type="text" id="aiInflationPct" class="form-control" style="max-width:125px;" value="${Num.format(savedCfg.inflationPct)}" oninput="Pages._aiCalc()" />
                  </div>
                  <div class="form-group">
                    <label>ضریب احتیاطی / صندوق ذخیره (٪)</label>
                    <input type="text" id="aiReservePct" class="form-control" style="max-width:125px;" value="${Num.format(savedCfg.reservePct)}" oninput="Pages._aiCalc()" />
                  </div>
                  <div class="form-group">
                    <label>هزینه‌های خاص پیش‌بینی‌شده</label>
                    <input type="text" inputmode="decimal" id="aiSpecialCostsAmount" class="form-control" style="max-width:170px;" value="" placeholder="مبلغ هزینه‌های خاص" oninput="Pages._formatSpecialForecastAmount(this)" onblur="Pages._formatSpecialForecastAmount(this)" />
                  </div>
                  <div class="form-group">
                    <label>روش تسهیم پیشنهادی</label>
                    <select id="aiMethod" class="form-control" onchange="Pages._aiCalc()">
                      <option value="equal" ${savedCfg.method === 'equal' ? 'selected' : ''}>مساوی بین واحدها</option>
                      <option value="area" ${savedCfg.method === 'area' ? 'selected' : ''}>بر اساس متراژ</option>
                      <option value="residents" ${savedCfg.method === 'residents' ? 'selected' : ''}>بر اساس تعداد ساکنان</option>
                      <option value="parking" ${savedCfg.method === 'parking' ? 'selected' : ''}>بر اساس تعداد پارکینگ</option>
                    </select>
                  </div>
                </div>
              </div>
              <div id="aiForecastResult"></div>
            `
          );

          this._aiCalc = calcForecast;
          this._formatSpecialForecastAmount = input => {
            if (!input) return;
            const raw = String(input.value || '').replace(/[^0-9۰-۹٠-٩]/g, '');
            const amount = Num.parseAmount(raw);
            input.value = raw ? `${Num.format(amount)} ${DB.state.settings.currency || 'ریال'}` : '';
            calcForecast();
          };
          calcForecast();
        },

        _applyForecastToIssue() {
          const data = this._lastForecastResult;
          if (!data || data.suggestedTotal <= 0) {
            return UI.toast('مبلغ پیشنهادی معتبر نیست.', 'error');
          }
          UI.navigate('chg_issue_manual');
          setTimeout(() => {
            const methEl = document.getElementById('chgMethod');
            const amtEl = document.getElementById('chgTotalAmt');
            if (methEl) methEl.value = data.method || 'equal';
            if (amtEl) {
              amtEl.value = Num.format(Num.fromBaseRial(data.suggestedTotal));
            }
            this._updateChargePreview();
            UI.toast('مبلغ کل و روش تسهیم پیشنهادی در فرم صدور شارژ قرار گرفت.');
          }, 50);
        },

        _printForecastReport(buildingId) {
          const b = DB.state.buildings.find(x => x.id === buildingId);
          const data = this._lastForecastResult;
          if (!data) return;
          const currency = DB.state.settings.currency || 'ریال';
          const methodLabels = { equal: 'مساوی بین واحدها', area: 'بر اساس متراژ', residents: 'بر اساس تعداد ساکنان', parking: 'بر اساس تعداد پارکینگ' };
          const html = `
            <div style="margin-bottom:12px;font-size:12px;line-height:2;">
              <div><strong>بازه بررسی سوابق هزینه:</strong> ${Num.format(data.monthsWin)} ماه اخیر</div>
              <div><strong>میانگین هزینه ماهانه استخراج‌شده:</strong> ${Num.money(data.avgMonthlyExp)} | <strong>جمع هزینه‌های بازه:</strong> ${Num.money(data.totalRecentExp)}</div>
              <div><strong>هزینه‌های جاری:</strong> ${Num.money(data.currentExpSum)} | <strong>هزینه‌های غیرجاری / سرمایه‌ای:</strong> ${Num.money(data.nonCurrentExpSum)} | <strong>میانگین شارژ قبلی:</strong> ${Num.money(data.avgMonthlyCharge)}</div>
              <div><strong>نرخ تورم:</strong> ${Num.format(data.inflationPct)}٪ (${Num.money(data.inflationAmount)}) | <strong>ضریب احتیاطی:</strong> ${Num.format(data.reservePct)}٪ (${Num.money(data.reserveAmount)})</div>
              <div><strong>هزینه‌های خاص پیش‌بینی‌شده:</strong> ${Num.money(data.specialCostsAmount || 0)}</div>
              <div><strong>شارژ کل پیشنهادی دوره آینده:</strong> ${Num.money(data.suggestedTotal)}</div>
              <div><strong>روش تسهیم شارژ:</strong> ${methodLabels[data.method] || data.method}</div>
            </div>
            <h3 style="font-size:14px;margin:12px 0 8px;">جدول سهم پیشنهادی شارژ هر واحد</h3>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr><th>ردیف</th><th>واحد</th><th>مالک</th><th>مستأجر</th><th>متراژ</th><th>تعداد ساکنان</th><th>تعداد پارکینگ</th><th>سهم پیشنهادی شارژ</th></tr>
                </thead>
                <tbody>
                  ${data.dist.map((d, idx) => {
                    const owner = DB.state.persons.find(p => p.id === d.unit.ownerId);
                    const tenant = DB.state.persons.find(p => p.id === d.unit.tenantId);
                    return `<tr><td>${Num.format(idx + 1)}</td><td>واحد ${Num.formatText(d.unit.unitNumber)}</td><td>${UI.esc(owner?.fullName || '-')}</td><td>${UI.esc(tenant?.fullName || '-')}</td><td>${Num.format(d.unit.area)} متر</td><td>${Num.format(d.unit.residentsCount || 1)} نفر</td><td>${Num.format(d.unit.parkingCount || 0)}</td><td><strong>${Num.money(d.amount)}</strong></td></tr>`;
                  }).join('') || `<tr><td colspan="8" style="text-align:center;">واحد فعالی برای محاسبه سهم وجود ندارد یا پارکینگ‌ها برای روش انتخابی تعریف نشده‌اند.</td></tr>`}
                </tbody>
              </table>
            </div>
          `;
          UI.printCurrentPage(`گزارش کامل پیش‌بینی و پیشنهاد شارژ (${UI.esc(b?.name || '')})`, html);
        },

        tasks() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const stF = document.getElementById('tskStatusFilter')?.value || 'در انتظار';
            const list = DB.forBuilding('tasks')
              .map((t, origIdx) => ({ t, origIdx }))
              .filter(({ t }) => {
                const status = (t.status || 'در انتظار').replace(/‌/g, ' ');
                return stF === 'all' || status === stF;
              })
              .sort((a, z) => {
                const cmp = Jalali.compare(a.t.dueDate, z.t.dueDate);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.t);

            document.getElementById('tskTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-muted);">وظیفه یا یادآوری با این وضعیت یافت نشد.</td></tr>`
              : list.map((t, idx) => {
                  const isDone = ['انجام‌شده', 'انجام شده'].includes((t.status || '').replace(/‌/g, ' '));
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(t.recordCode || '-')}</span></td>
                      <td><strong>${UI.esc(t.title)}</strong><div style="font-size:11.5px;color:var(--text-muted);">${UI.esc(t.desc || '')}</div></td>
                      <td>${Num.formatText(t.dueDate || '-')}</td>
                      <td><span class="badge-pill ${t.priority === 'فوری' ? 'badge-danger' : 'badge-info'}">${UI.esc(t.priority || 'عادی')}</span></td>
                      <td><span class="badge-pill ${isDone ? 'badge-success' : 'badge-warning'}">${isDone ? 'انجام شده' : 'در انتظار'}</span></td>
                      <td class="no-print">
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-yellow btn-sm" onclick="Modals.taskForm('${t.id}')">ویرایش / وضعیت</button>
                          <button type="button" class="btn btn-danger btn-sm" onclick="Actions.confirmDeleteRecord('tasks','${t.id}')">حذف</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            `یادآوری و وظایف مدیریتی (${b.name})`,
            'ثبت و پیگیری کارهای دوره‌ای، بازرسی آسانسور، تمدید بیمه ساختمان و جلسات مجمع (فیلتر پیش‌فرض: در انتظار)',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters">
                  <select id="tskStatusFilter" class="form-control" style="max-width:190px;" onchange="Pages._tskRender()">
                    <option value="در انتظار" selected>در انتظار</option>
                    <option value="انجام شده">انجام شده</option>
                    <option value="all">همه وضعیت‌ها</option>
                  </select>
                </div>
                <button type="button" class="btn btn-teal" onclick="Modals.taskForm()">+ افزودن وظیفه / یادآور</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>عنوان وظیفه</th>
                      <th>تاریخ سررسید</th>
                      <th>اولویت</th>
                      <th>وضعیت</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="tskTbody"></tbody>
                </table>
              </div>
            `
          );
          this._tskRender = renderTable;
          renderTable();
        },

        repairs() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const stF = document.getElementById('repStatusFilter')?.value || 'در انتظار';
            const list = DB.forBuilding('repairs')
              .map((r, origIdx) => ({ r, origIdx }))
              .filter(({ r }) => {
                const status = ['انجام‌شده', 'انجام شده'].includes((r.status || '').replace(/‌/g, ' ')) ? 'انجام شده' : 'در انتظار';
                return stF === 'all' || status === stF;
              })
              .sort((a, z) => {
                const cmp = Jalali.compare(z.r.date, a.r.date);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.r);

            document.getElementById('repTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">درخواست تعمیراتی ثبت نشده است.</td></tr>`
              : list.map((r, idx) => {
                  const u = DB.state.units.find(x => x.id === r.unitId);
                  const isDone = ['انجام‌شده', 'انجام شده'].includes((r.status || '').replace(/‌/g, ' '));
                  const badge = isDone ? 'badge-success' : 'badge-warning';
                  return `
                    <tr>
                      <td>${Num.format(idx + 1)}</td>
                      <td><span class="rec-code-badge">${UI.esc(r.recordCode || '-')}</span></td>
                      <td>${Num.formatText(r.date)}</td>
                      <td>${u ? `واحد ${Num.formatText(u.unitNumber)}` : 'مشاعات'}</td>
                      <td><strong>${UI.esc(r.title)}</strong></td>
                      <td>${UI.esc(r.priority || 'متوسط')}</td>
                      <td><span class="badge-pill ${badge}">${isDone ? 'انجام شده' : 'در انتظار'}</span></td>
                      <td class="no-print">
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-yellow btn-sm" onclick="Modals.repairForm('${r.id}')">ویرایش / وضعیت</button>
                          <button type="button" class="btn btn-danger btn-sm" onclick="Actions.confirmDeleteRecord('repairs','${r.id}')">حذف</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('');
          };

          root.innerHTML = UI.pageShell(
            `درخواست‌های تعمیرات ساختمان (${b.name})`,
            'ثبت خرابی‌های مشاعات و واحدها، تعیین اولویت و پیگیری وضعیت انجام',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters">
                  <select id="repStatusFilter" class="form-control" style="max-width:190px;" onchange="Pages._repRender()" aria-label="فیلتر وضعیت درخواست‌های تعمیرات">
                    <option value="در انتظار" selected>در انتظار</option>
                    <option value="انجام شده">انجام شده</option>
                    <option value="all">همه وضعیت‌ها</option>
                  </select>
                </div>
                <button type="button" class="btn btn-teal" onclick="Modals.repairForm()">+ ثبت درخواست تعمیرات</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>تاریخ</th>
                      <th>محل / واحد</th>
                      <th>شرح خرابی</th>
                      <th>اولویت</th>
                      <th>وضعیت</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="repTbody"></tbody>
                </table>
              </div>
            `
          );
          this._repRender = renderTable;
          renderTable();
        },

        notices() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');
          const allNotices = DB.forBuilding('notices')
            .map((n, origIdx) => ({ n, origIdx }))
            .sort((a, z) => {
              const cmp = Jalali.compare(z.n.date, a.n.date);
              return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
            })
            .map(x => x.n);
          const q = Num.normalizeSearch(document.getElementById('noticeSearch')?.value || '');
          const list = allNotices.filter(n => !q || Num.normalizeSearch(`${n.recordCode || ''} ${n.title || ''} ${n.audience || ''} ${n.date || ''} ${n.body || ''}`).includes(q));

          root.innerHTML = UI.pageShell(
            `ثبت اطلاعیه‌های ساختمان (${b.name})`,
            'تنظیم اطلاعیه‌های رسمی با سربرگ نام ساختمان و لوگوی مدیرا جهت نصب در تابلو اعلانات و چاپ',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters"><input type="text" id="noticeSearch" class="form-control" style="width:360px;max-width:100%;" placeholder="جستجو عنوان، متن، کد یا مخاطبان اطلاعیه..." value="${UI.esc(q)}" oninput="Pages._noticeRender()" /></div>
                <span>تعداد اطلاعیه‌ها: <strong>${Num.format(list.length)}</strong></span>
                <button type="button" class="btn btn-teal" onclick="Modals.noticeForm()">+ صدور اطلاعیه جدید</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>تاریخ</th>
                      <th>عنوان اطلاعیه</th>
                      <th>مخاطبان</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list.length === 0
                      ? `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-muted);">هنوز اطلاعیه‌ای صادر نشده است.</td></tr>`
                      : list.map((n, idx) => `
                          <tr>
                            <td>${Num.format(idx + 1)}</td>
                            <td><span class="rec-code-badge">${UI.esc(n.recordCode || '-')}</span></td>
                            <td>${Num.formatText(n.date)}</td>
                            <td><strong>${UI.esc(n.title)}</strong></td>
                            <td>${UI.esc(n.audience || 'کلیه ساکنان و مالکین')}</td>
                            <td class="no-print">
                              <div style="display:flex;gap:4px;">
                                <button type="button" class="btn btn-teal btn-sm" onclick="Modals.noticePreview('${n.id}')">مشاهده و چاپ رسمی</button>
                                <button type="button" class="btn btn-yellow btn-sm" onclick="Modals.noticeForm('${n.id}')">ویرایش</button>
                                <button type="button" class="btn btn-danger btn-sm" onclick="Actions.confirmDeleteRecord('notices','${n.id}')">حذف</button>
                              </div>
                            </td>
                          </tr>
                        `).join('')
                    }
                  </tbody>
                </table>
              </div>
            `
          );
          this._noticeRender = () => this.notices();
        },

        documents() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          const renderTable = () => {
            const q = Num.normalizeSearch(document.getElementById('docSearch')?.value || this._docSearchQuery || '');
            const list = DB.forBuilding('documents')
              .map((d, origIdx) => ({ d, origIdx }))
              .sort((a, z) => {
                const cmp = Jalali.compare(z.d.date, a.d.date);
                return cmp !== 0 ? cmp : (z.origIdx - a.origIdx);
              })
              .map(x => x.d)
              .filter(d => !q || Num.normalizeSearch(`${d.recordCode || ''} ${d.title || ''} ${d.category || ''} ${d.date || ''} ${d.description || ''}`).includes(q));

            document.getElementById('docTbody').innerHTML = list.length === 0
              ? `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-muted);">سند یا مدرکی بارگذاری نشده است.</td></tr>`
              : list.map((d, idx) => `
                  <tr>
                    <td>${Num.format(idx + 1)}</td>
                    <td><span class="rec-code-badge">${UI.esc(d.recordCode || '-')}</span></td>
                    <td>${Num.formatText(d.date)}</td>
                    <td><strong>${UI.esc(d.title)}</strong></td>
                    <td>${UI.esc(d.category || 'عمومی')}</td>
                    <td>${Attachments.renderList(d.attachments)}</td>
                    <td class="no-print"><button type="button" class="btn btn-danger btn-sm" onclick="Actions.confirmDeleteRecord('documents','${d.id}')">حذف</button></td>
                  </tr>
                `).join('');
          };

          root.innerHTML = UI.pageShell(
            `اسناد، مدارک و ضمائم ساختمان (${b.name})`,
            'بایگانی دیجیتال صورتجلسات مجمع عمومی، بیمه‌نامه ساختمان، قراردادهای پیمانکاری و مجوزها',
            `
              <div class="toolbar-bar">
                <div class="toolbar-filters"><input type="text" id="docSearch" class="form-control" style="width:360px;max-width:100%;" placeholder="جستجو عنوان، دسته‌بندی، کد یا توضیحات مدرک..." value="${UI.esc(this._docSearchQuery || '')}" oninput="Pages._docSearchQuery=this.value; Pages._docRender()" /></div>
                <span>فایل‌های پیوست‌شده مستقیماً در مرورگر قابل باز کردن و چاپ هستند.</span>
                <button type="button" class="btn btn-teal" onclick="Modals.documentForm()">+ بارگذاری مدرک جدید</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>کد رکورد</th>
                      <th>تاریخ</th>
                      <th>عنوان مدرک</th>
                      <th>دسته‌بندی</th>
                      <th>فایل ضمیمه</th>
                      <th class="no-print">عملیات</th>
                    </tr>
                  </thead>
                  <tbody id="docTbody"></tbody>
                </table>
              </div>
            `
          );
          this._docRender = renderTable;
          renderTable();
        },

        rules() {
          const b = UI.requireActiveBuilding();
          if (!b) return;
          const root = document.getElementById('mainContent');

          // متن کامل و دقیق قانون تملک آپارتمان‌ها و اصلاحات و تبصره‌های آن مطابق فایل مرجع rules.docx (اصلاح شماره ۱۰)
          const OFFICIAL_APARTMENT_LAW = [
            {
              art: 'ماده 1',
              text: 'مالكيت در آپارتمانهاي مختلف و محلهاي پيشه و سكناي يك ساختمان شامل دو قسمت است: مالكيت قسمتهاي اختصاصي و مالكيت قسمت هاي مشترك.'
            },
            {
              art: 'ماده 2',
              text: 'قسمتهاي مشترك مذكور در اينقانون عبارت از قسمتهائي از ساختمان است كه حق استفاده از آن منحصر به يك يا چند آپارتمان يا محل‌پيشه مخصوص نبوده و بكليه مالكين بنسبت قسمت اختصاصي آنها تعلق ميگيرد بطور كلي قسمتهائي كه براي استفاده اختصاصي تشخيص داده‌نشده است يا در اسناد مالكيت ملك اختصاصي يك يا چند نفر از مالكين تلقي نشده از قسمتهاي مشترك محسوب ميشود مگر آنكه تعلق آن بقسمت‌معيني بر طبق عرف و عادت محل مورد ترديد نباشد.'
            },
            {
              art: 'ماده 3',
              text: 'حقوق هر مالك در قسمت اختصاصي و حصه او در قسمتهاي مشترك غيرقابل تفكيك بوده و در صورت انتقال قسمت اختصاصي بهر صورتيكه باشد انتقال قسمت مشترك قهري خواهد بود.'
            },
            {
              art: 'ماده 4 (اصلاحي 1376/03/11)',
              text: 'حقوق و تعهدات و همچنين سهم هر يك از مالكان قسمتهاي اختصاصي از مخارج قسمتهاي مشترك متناسب است با نسبت مساحت قسمت ‌اختصاصي به مجموع مساحت قسمتهاي اختصاصي تمام ساختمان به جز هزينه‌هايي كه به دليل عدم ارتباط با مساحت زيربنا به نحو مساوي تقسيم‌خواهد شد و يا اينكه مالكان ترتيب ديگري را براي تقسيم حقوق و تعهدات و مخارج پيش ‌بيني كرده باشند. پرداخت هزينه ‌هاي مشترك اعم از اينكه‌ملك مورد استفاده قرار گيرد يا نگيرد الزامي است.',
              notes: [
                {
                  title: 'تبصره 1 (الحاقي 1376/03/11)',
                  text: 'مديران مجموعه با رعايت مفاد اين قانون، ميزان سهم هر يك از مالكان يا استفاده‌كنندگان را تعيين مي‌كند.'
                },
                {
                  title: 'تبصره 2 (الحاقي 1376/03/11)',
                  text: 'در صورت موافقت مالكاني كه داراي اكثريت مساحت زيربناي اختصاصي ساختمان مي‌باشند هزينه ‌هاي مشترك بر اساس نرخ معيني كه به‌تصويب مجمع عمومي ساختمان مي ‌رسد، حسب زيربناي اختصاصي هر واحد، محاسبه مي‌شود.'
                },
                {
                  title: 'تبصره 3 (الحاقي 1376/03/11)',
                  text: 'چنانچه چگونگي استقرار حياط ساختمان يا بالكن يا تراس مجموعه به گونه‌اي باشد كه تنها از يك يا چند واحد مسكوني، امكان دسترسي ‌به آن باشد، هزينه حفظ و نگهداري آن قسمت به عهده استفاده‌كننده يا استفاده‌كنندگان است.'
                }
              ]
            },
            {
              art: 'ماده 5',
              text: 'انواع شركتهاي موضوع ماده 20 قانون تجارت كه بقصد ساختمان خانه و آپارتمان و محل كسب بمنظور سكونت يا‌پيشه يا اجاره يا فروش تشكيل ميشود از انجام ساير معاملات بازرگاني غيرمربوط بكارهاي ساختماني ممنوعند.'
            },
            {
              art: 'ماده 6',
              text: 'چنانچه قراردادي بين مالكين يك ساختمان وجود نداشته باشد كليه تصميمات مربوط باداره و امور مربوط بقسمت ‌هاي مشترك باكثريت آراء مالكيني است كه بيش از نصف مساحت تمام قسمتهاي اختصاصي را مالك باشند.',
              notes: [
                {
                  title: 'تبصره',
                  text: 'نشاني مالكين براي ارسال كليه دعوت نامه‌ها و اعلام تصميمات مذكور در اينقانون همان محل اختصاصي آنها در ساختمان است مگر اينكه مالك نشاني ديگري را در همان شهر براي اين امر تعيين كرده باشد.'
                }
              ]
            },
            {
              art: 'ماده 7',
              text: 'هر گاه يك آپارتمان يا يك محل كسب داراي مالكين متعدد باشد مالكين يا قائم مقام قانوني آنها مكلفند يك نفر نماينده از طرف خود براي‌اجراي مقررات اين قانون و پرداخت حصه مخارج مشترك تعيين و معرفي نمايند در صورتيكه اشخاص مزبور بتكليف فوق عمل نكنند رأي اكثريت بقيه مالكين نسبت بتمام معتبر خواهد بود مگر اينكه عده حاضر كمتر از ثلث مالكين باشد كه در اينصورت براي يكدفعه تجديد دعوت خواهد شد.'
            },
            {
              art: 'ماده 8',
              text: 'در هر ساختمان مشمول مقررات اين قانون در صورتيكه عده مالكين بيش از سه نفر باشد مجمع عمومي مالكين مكلفند مدير يا مديراني ‌از بين خود يا از خارج انتخاب نمايند طرز انتخاب مدير از طرف مالكين و وظايف و تعهدات مدير و امور مربوط بمدت مديريت و ساير موضوعات‌مربوطه در آئيننامه اينقانون تعيين خواهد شد.'
            },
            {
              art: 'ماده 9',
              text: 'هر يك از مالكين ميتوانند با رعايت مقررات اين قانون و ساير مقررات ساختماني عملياتي را كه براي استفاده بهتري از قسمت اختصاصي ‌خود مفيد ميداند انجام دهد هيچيك از مالكين حق ندارند بدون موافقت اكثريت ساير مالكين تغييراتي در محل يا شكل در يا سردر يا نماي خارجي در ‌قسمت اختصاصي خود كه در مرئي و منظر باشد بدهند.'
            },
            {
              art: 'ماده 10',
              text: 'هر كس آپارتماني را خريداري مينمايد بنسبت مساحت قسمت اختصاصي خريداري خود در زميني كه ساختمان روي آن بنا شده يا ‌اختصاص بساختمان دارد مشاعاً سهيم ميگردد مگر آنكه مالكيت زمين مزبور بعلت وقف يا خالصه بودن يا علل ديگر متعلق بغير باشد كه در اينصورت بايد اجور آن را بهمان نسبت بپردازد مخارج مربوط بمحافظت ملك و جلوگيري از انهدام و اداره و استفاده از اموال و قسمتهاي مشترك و‌بطور كلي مخارجي كه جنبه مشترك دارد و يا بعلت طبع ساختمان يا تأسيسات آن اقتضا دارد يك جا انجام شود نيز بايد بتناسب حصه هر مالك ‌بترتيبي كه در آئيننامه ذكر خواهد شد پرداخت شود هر چند آن مالك از استفاده از آنچه كه مخارج براي آنست صرفنظر نمايد.'
            },
            {
              art: 'ماده 10 مكرر (اصلاحي 1359/03/17)',
              text: 'در صورت امتناع مالك يا استفاده كننده از پرداخت سهم خود از هزينه هاي مشترك از طرف مدير يا هيئت مديران وسيله اظهارنامه با ذكر مبلغ بدهي و صورت ريز آن مطالبه ميشود. هر گاه مالك يا استفاده كننده ظرف ده روز از تاريخ ابلاغ اظهارنامه سهم بدهي خود را نپردازد مدير يا هيئت مديران ميتوانند به تشخيص خود و با توجه به امكانات از دادن خدمات مشترك از قبيل شوفاژ ـ تهويه مطبوع ـ آب گرم ـ برق ـ گاز و غيره باو خودداري كنند و در صورتيكه مالك و يا استفاده كننده همچنان اقدام به تصفيه حساب ننمايد اداره ثبت محل وقوع آپارتمان به تقاضاي مدير يا هيئت مديران براي وصول وجه مزبور بر طبق اظهارنامه ابلاغ شده اجرائيه صادر خواهد كرد. عمليات اجرائي وفق مقررات اجراي اسناد رسمي صورت خواهد گرفت و در هر حال مدير يا هيئت مديران موظف ميباشند كه بمحض وصول وجوه مورد مطالبه يا ارائه دستور موقت دادگاه نسبت به برقراري مجدد خدمات مشترك فوراً اقدام نمايند.',
              notes: [
                {
                  title: 'تبصره 1 (اصلاحي 1376/03/11)',
                  text: 'در صورتي كه عدم ارائه خدمات مشترك ممكن يا مؤثر نباشد، مدير يا مديران مجموعه مي ‌توانند به مراجع قضايي شكايت كنند، دادگاهها‌موظفند اين گونه شكايات را خارج از نوبت رسيدگي و واحد بدهكار را از دريافت خدمات دولتي كه به مجموعه ارائه مي ‌شود محروم كنند و تا دو برابر‌مبلغ بدهي به نفع مجموعه جريمه نمايند. استفاده مجدد از خدمات موكول به پرداخت هزينه‌هاي معوق واحد مربوط بنا به گواهي مدير يا مديران و يا به حكم دادگاه و نيز هزينه مربوط به استفاده‌مجدد خواهد بود.'
                },
                {
                  title: 'تبصره 2 (اصلاحي 1376/03/11)',
                  text: 'رونوشت مدارك مثبت سمت مدير يا هيئت مديران و صورت ريز سهم مالك يا استفاده كننده از هزينه هاي مشترك و رونوشت اظهارنامه ابلاغ شده بمالك يا استفاده كننده بايد ضميمه تقاضانامه صدور اجرائيه گردد.'
                },
                {
                  title: 'تبصره 3 (اصلاحي 1376/03/11)',
                  text: 'نظر مدير يا هيئت مديران ظرف ده روز پس از ابلاغ اظهارنامه بمالك در دادگاه نخستين محل وقوع آپارتمان قابل اعتراض است، دادگاه خارج از نوبت و بدون رعايت تشريفات آئين دادرسي مدني به موضوع رسيدگي و رأي ميدهد اين رأي قطعي است. در موارديكه طبق ماده فوق تصميم به قطع خدمات مشترك اتخاذ شده و رسيدگي سريع به اعتراض ممكن نباشد دادگاه به محض وصول اعتراض اگر دلائل را قوي تشخيص دهد دستور متوقف گذاردن تصميم قطع خدمات مشترك را تا صدور رأي خواهد داد.'
                },
                {
                  title: 'تبصره 4 (اصلاحي 1376/03/11)',
                  text: 'مقررات قانون تملك آپارتمان در خصوص نحوه اداره و و صول هزينه هاي مشترك مربوط به حفظ و نگاهداري اعيانات و تاسيسات اختصاصي و اشتراكي در مورد شهرك ها و مجتمع هاي مسكوني كه فاقد شهرداري ميباشند قابل اجرا و اعمال ميباشد. نحوه تشخيص هزينه ها و ترتيب پرداخت آنرا اساسنامه سازمان مالكان تعيين خواهد كرد.'
                },
                {
                  title: 'تبصره 5 (الحاقي 1376/03/11)',
                  text: 'در صورتيكه مالك يا استفاده كننده مجدداً و مكرراً در دادگاه محكوم به پرداخت هزينه هاي مشترك گردد علاوه بر ساير پرداختي ها مكلف به پرداخت مبلغي معادل مبلغ محكوم بها بعنوان جريمه ميباشد.'
                }
              ]
            },
            {
              art: 'ماده 11',
              text: 'دولت مكلف است ظرف سه ماه پس از تصويب اينقانون آئين نامه ‌هاي اجرائي آنرا تهيه و بعد از تصويب هيئت وزيران بمورد اجرا بگذارد. دولت مأمور اجراي اينقانون است.'
            },
            {
              art: 'ماده 12 (الحاقي 1376/03/11)',
              text: 'دفاتر اسناد رسمي موظف مي ‌باشند در هنگام تنظيم هر نوع سند انتقال، اجاره، رهن، صلح، هبه و غيره گواهي مربوط به تسويه حساب ‌هزينه‌هاي مشترك را كه به تاييد مدير يا مديران ساختمان رسيده باشد از مالك يا قائم مقام او مطالبه نمايند و يا با موافقت مدير يا مديران تعهد منتقل ‌اليه را به پرداخت بدهي ‌هاي معوق مالك نسبت به هزينه‌هاي موضوع اين قانون در سند تنظيمي قيد نمايند.'
            },
            {
              art: 'ماده 13 (الحاقي 1376/03/11)',
              text: 'در صورتي كه به تشخيص سه نفر از كارشناسان رسمي دادگستري عمر مفيد ساختمان به پايان رسيده و يا به هر دليل ديگري ساختمان دچار ‌فرسودگي كلي شده باشد و بيم خطر يا ضرر مالي و جاني برود و اقليت مالكان قسمتهاي اختصاصي در تجديد بناي آن موافق نباشند، آن دسته از مالكان ‌كه قصد بازسازي مجموعه را دارند، مي‌توانند بر اساس حكم دادگاه، با تأمين مسكن استيجاري مناسب براي مالك يا مالكان كه از همكاري خودداري ‌مي‌ورزند نسبت به تجديد بناي مجموعه اقدام نمايند و پس از اتمام عمليات بازسازي و تعيين سهم هر يك از مالكان از بنا و هزينه ‌هاي انجام شده، سهم‌مالك يا مالكان ياد شده را به اضافه اجوري كه براي مسكن اجاري ايشان پرداخت شده ‌است از اموال آنها از جمله همان واحد استيفا كنند. در صورت ‌عدم توافق در انتخاب كارشناسان، وزارت مسكن و شهرسازي با درخواست مدير يا هيأت مديره اقدام به انتخاب كارشناسان ياد شده خواهد كرد.',
              notes: [
                {
                  title: 'تبصره 1 (الحاقي 1376/03/11)',
                  text: 'مدير يا مديران مجموعه به نمايندگي از طرف مالكان مي‌توانند اقدامات موضوع اين ماده را انجام دهند.'
                },
                {
                  title: 'تبصره 2 (الحاقي 1376/03/11)',
                  text: 'چنانچه مالك خودداري كننده از همكاري اقدام به تخليه واحد متعلق به خود به منظور تجديد بنا نكند، حسب درخواست مدير يا مديران‌مجموعه، رئيس دادگستري يا رئيس مجتمع قضايي محل با احراز تأمين مسكن مناسب براي وي توسط ساير مالكان، دستور تخليه آپارتمان ياد شده را‌صادر خواهد كرد.'
                }
              ]
            },
            {
              art: 'ماده 14 (الحاقي 1376/03/11)',
              text: 'مدير يا مديران مكلفند تمام بنا را به عنوان يك واحد در مقابل آتش ‌سوزي بيمه نمايند. سهم هر يك از مالكان به تناسب سطح زيربناي ‌اختصاصي آنها وسيله مدير يا مديران تعيين و از شركاء اخذ و به بيمه ‌گر پرداخت خواهد شد. در صورت عدم اقدام و بروز آتش ‌سوزي مدير يا مديران‌مسئول جبران خسارات وارده مي ‌باشند.'
            },
            {
              art: 'ماده 15 (الحاقي 1376/03/11)',
              text: 'ثبت اساسنامه موضوع اين قانون الزامي نيست.'
            }
          ];

          const getEditableLaws = () => Array.isArray(DB.state.officialApartmentLaw) ? DB.state.officialApartmentLaw : OFFICIAL_APARTMENT_LAW;
          const renderRulesContent = () => {
            const lawItems = getEditableLaws();
            const rawQ = document.getElementById('rulesSearchInput')?.value || '';
            const q = Num.normalizeSearch(rawQ);
            const customRules = DB.forBuilding('buildingRules');

            const filteredLaws = lawItems.map(item => {
              const notesArr = Array.isArray(item.notes) ? item.notes : [];
              if (!q) return { ...item, matchedNotes: notesArr, matched: true };

              const mainHay = Num.normalizeSearch(`${item.art} ${item.text}`);
              const mainMatch = mainHay.includes(q);
              const matchedNotes = notesArr.filter(nt =>
                Num.normalizeSearch(`${nt.title} ${nt.text}`).includes(q)
              );

              if (mainMatch) {
                return { ...item, matchedNotes: notesArr, matched: true };
              }
              if (matchedNotes.length > 0) {
                return { ...item, matchedNotes, matched: true };
              }
              return { ...item, matchedNotes: [], matched: false };
            }).filter(x => x.matched);

            const filteredCustom = customRules.filter(r => {
              if (!q) return true;
              return Num.normalizeSearch(`${r.recordCode || ''} ${r.title} ${r.body} ${r.date || ''}`).includes(q);
            });

            const lawCont = document.getElementById('officialLawContainer');
            if (lawCont) {
              lawCont.innerHTML = filteredLaws.length === 0
                ? `<p style="color:var(--text-muted);padding:12px;">ماده یا تبصره‌ای مطابق عبارت جست‌وجو یافت نشد.</p>`
                : filteredLaws.map(item => `
                    <div style="border-bottom:1px solid var(--border-color);padding:11px 0;">
                      <strong style="color:var(--teal-dark);font-size:13.8px;">${Num.formatText(item.art)}</strong>
                      <p style="font-size:13px;color:var(--text-secondary);margin-top:4px;line-height:1.95;text-align:justify;">${Num.formatText(item.text)}</p>
                      ${item.matchedNotes && item.matchedNotes.length > 0 ? `
                        <div style="margin-top:7px;padding-right:14px;border-right:2px solid var(--gold);display:flex;flex-direction:column;gap:6px;">
                          ${item.matchedNotes.map(nt => `
                            <div style="background:var(--bg-subtle);padding:7px 10px;border-radius:7px;">
                              <strong style="font-size:12.3px;color:var(--text-primary);">${Num.formatText(nt.title)}:</strong>
                              <span style="font-size:12.5px;color:var(--text-secondary);line-height:1.9;"> ${Num.formatText(nt.text)}</span>
                            </div>
                          `).join('')}
                        </div>
                      ` : ''}
                    </div>
                  `).join('');
            }

            const customCont = document.getElementById('customRulesContainer');
            if (customCont) {
              customCont.innerHTML = filteredCustom.length === 0
                ? `<p style="color:var(--text-muted);">${q ? 'مصوبه یا تبصره داخلی مطابق جست‌وجو یافت نشد.' : 'هنوز مصوبه یا تبصره داخلی برای این ساختمان ثبت نشده است.'}</p>`
                : filteredCustom.map(r => `
                    <div style="border:1px solid var(--border-color);border-radius:8px;padding:11px;margin-bottom:8px;background:var(--bg-subtle);">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;gap:6px;">
                        <div>
                          <span class="rec-code-badge" style="margin-left:6px;">${UI.esc(r.recordCode || '-')}</span>
                          <strong>${UI.esc(r.title)}</strong>
                        </div>
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-yellow btn-sm" onclick="Modals.customRuleForm('${r.id}')">ویرایش</button>
                          <button type="button" class="btn btn-danger btn-sm" onclick="Actions.confirmDeleteRecord('buildingRules','${r.id}')">حذف</button>
                        </div>
                      </div>
                      <p style="font-size:12.8px;white-space:pre-line;line-height:1.9;">${UI.esc(r.body)}</p>
                      <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">تاریخ تصویب: ${Num.formatText(r.date || '-')}</div>
                    </div>
                  `).join('');
            }
          };

          root.innerHTML = UI.pageShell(
            `قوانین تملک آپارتمان‌ها و مقررات داخلی (${b.name})`,
            'متن کامل قانون تملک آپارتمان‌ها (مواد ۱ تا ۱۵ و کلیه تبصره‌ها) همراه با مصوبات داخلی مجمع عمومی ساختمان',
            `
              <div class="toolbar-bar" style="margin-bottom:14px;">
                <div class="toolbar-filters" style="width:100%;">
                  <input
                    type="text"
                    id="rulesSearchInput"
                    class="form-control"
                    style="max-width:440px;"
                    placeholder="جست‌وجو در شماره ماده، متن مواد، تبصره‌های قانونی و مصوبات داخلی..."
                    oninput="Pages._renderRules()"
                  />
                  <button type="button" class="btn btn-outline btn-sm" onclick="const inp=document.getElementById('rulesSearchInput'); if(inp){inp.value=''; Pages._renderRules();}">پاک کردن جست‌وجو</button>
                </div>
              </div>

              <div class="dash-two-col">
                <div class="card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                    <h3 style="font-size:15px;font-weight:800;margin:0;">متن قانون تملک آپارتمان‌ها (مواد و تبصره‌ها)</h3>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                      <button type="button" class="btn btn-yellow btn-sm" onclick="Pages._editOfficialLaws()">ویرایش قوانین</button>
                      <button type="button" class="btn btn-teal btn-sm" onclick="Pages._addOfficialLaw()">+ افزودن قانون / آئین نامه اجرایی جدید</button>
                    </div>
                  </div>
                  <div id="officialLawContainer"></div>
                </div>

                <div class="card">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="font-size:15px;font-weight:800;">تبصره‌ها و مصوبات داخلی این ساختمان</h3>
                    <button type="button" class="btn btn-teal btn-sm" onclick="Modals.customRuleForm()">+ افزودن مصوبه / تبصره</button>
                  </div>
                  <div id="customRulesContainer"></div>
                </div>
              </div>
            `
          );

          this._renderRules = renderRulesContent;
          this._editOfficialLaws = () => {
            const laws = getEditableLaws();
            const options = laws.map((law, i) => `<option value="${i}">${UI.esc(law.art || `ماده ${i + 1}`)}</option>`).join('');
            const firstText = laws[0]?.text || '';
            UI.openModal('ویرایش متن قانون تملک آپارتمان‌ها', `
              <div class="form-grid">
                <div class="form-group" style="grid-column:1 / -1;">
                  <label for="mOfficialLawSelect">انتخاب ماده برای ویرایش</label>
                  <select id="mOfficialLawSelect" class="form-control" onchange="Pages._loadOfficialLawForEdit()">
                    ${options}
                  </select>
                </div>
                <div class="form-group" style="grid-column:1 / -1;">
                  <label for="mOfficialLawText">متن ماده / قانون</label>
                  <textarea id="mOfficialLawText" class="form-control" rows="8" placeholder="متن کامل ماده را وارد کنید...">${UI.esc(firstText)}</textarea>
                </div>
              </div>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
              <button type="button" class="btn btn-teal" onclick="Pages._saveOfficialLawEdit()">ذخیره تغییرات</button>
            `, true);
            this._officialLawEditSnapshot = JSON.parse(JSON.stringify(laws));
          };

          this._addOfficialLaw = () => {
            UI.openModal('افزودن قانون / آیین‌نامه اجرایی جدید', `
              <div class="form-grid">
                <div class="form-group" style="grid-column:1 / -1;">
                  <label for="mOfficialLawNewNumber">شماره / عنوان قانون یا آیین‌نامه</label>
                  <input id="mOfficialLawNewNumber" class="form-control" type="text" placeholder="مثلاً ۲۸ یا آیین‌نامه اجرایی ماده ۱۴" />
                </div>
                <div class="form-group" style="grid-column:1 / -1;">
                  <label for="mOfficialLawNewText">متن قانون / آیین‌نامه</label>
                  <textarea id="mOfficialLawNewText" class="form-control" rows="8" placeholder="متن کامل قانون یا آیین‌نامه را وارد کنید..."></textarea>
                </div>
              </div>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
              <button type="button" class="btn btn-green" onclick="Pages._saveOfficialLawAdd()">ثبت قانون جدید</button>
            `, true);
          };

          this._saveOfficialLawAdd = () => {
            const laws = JSON.parse(JSON.stringify(getEditableLaws()));
            const number = (document.getElementById('mOfficialLawNewNumber')?.value || '').trim();
            const text = (document.getElementById('mOfficialLawNewText')?.value || '').trim();
            if (!number) { UI.toast('شماره یا عنوان قانون / آیین‌نامه را وارد کنید.', 'warning'); return; }
            if (!text) { UI.toast('متن قانون / آیین‌نامه را وارد کنید.', 'warning'); return; }
            const normalized = Num.toLatin(number).replace(/[^0-9]/g, '');
            if (normalized && laws.some(x => String(x.art || '').replace(/[^0-9]/g, '') === normalized)) {
              UI.toast('این شماره قبلاً ثبت شده است.', 'warning'); return;
            }
            laws.push({ art: /^\d+$/.test(normalized) ? `قانون / آیین‌نامه شماره ${normalized}` : number, text });
            DB.state.officialApartmentLaw = laws;
            DB.save().then(ok => {
              if (ok) {
                UI.closeModal();
                UI.toast('قانون / آیین‌نامه جدید ذخیره شد.', 'success');
                renderRulesContent();
              }
            });
          };

          this._loadOfficialLawForEdit = () => {
            const laws = this._officialLawEditSnapshot || [];
            const idx = Number(document.getElementById('mOfficialLawSelect')?.value || 0);
            const text = document.getElementById('mOfficialLawText');
            const number = document.getElementById('mOfficialLawNewNumber');
            if (text && laws[idx]) text.value = laws[idx].text || '';
            if (number) number.value = '';
          };

          this._saveOfficialLawEdit = () => {
            const laws = JSON.parse(JSON.stringify(this._officialLawEditSnapshot || getEditableLaws()));
            const text = (document.getElementById('mOfficialLawText')?.value || '').trim();
            if (!text) { UI.toast('متن ماده را وارد کنید.', 'warning'); return; }
            const idx = Number(document.getElementById('mOfficialLawSelect')?.value || 0);
            if (!laws[idx]) return;
            laws[idx].text = text;
            DB.state.officialApartmentLaw = laws;
            DB.save().then(ok => {
              if (ok) {
                UI.closeModal();
                UI.toast('متن قوانین ذخیره شد.', 'success');
                renderRulesContent();
              }
            });
          };
          renderRulesContent();
        },

        settingsGeneral() {
          const s = DB.state.settings;
          const root = document.getElementById('mainContent');

          root.innerHTML = UI.pageShell(
            'تنظیمات عمومی و مالی مدیرا',
            'تنظیم واحد پول (ریال / تومان)، نمایش اعداد فارسی/انگلیسی و پوسته ظاهری برنامه',
            `
              <div class="card" style="max-width:720px;">
                <div class="form-grid">
                  <div class="form-group">
                    <label>نام مدیر یا هیئت مدیره ساختمان</label>
                    <input type="text" id="setMgrName" class="form-control" value="${UI.esc(s.managerName || '')}" />
                  </div>
                  <div class="form-group">
                    <label>شماره تماس مدیریت</label>
                    <input type="text" id="setMgrPhone" class="form-control" value="${UI.esc(s.managerPhone || '')}" />
                  </div>
                  <div class="form-group">
                    <label>واحد پول نمایش و ثبت مبالغ</label>
                    <select id="setCurrency" class="form-control">
                      <option value="ریال" ${s.currency === 'ریال' ? 'selected' : ''}>ریال (Rial)</option>
                      <option value="تومان" ${s.currency === 'تومان' ? 'selected' : ''}>تومان (Toman — معادل ۱۰ ریال)</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label>نوع نمایش ارقام و اعداد</label>
                    <select id="setDigitMode" class="form-control">
                      <option value="fa" ${s.digitMode === 'fa' ? 'selected' : ''}>اعداد فارسی (۱,۲۳۴)</option>
                      <option value="en" ${s.digitMode === 'en' ? 'selected' : ''}>اعداد انگلیسی (1,234)</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label>تم ظاهری نرم‌افزار</label>
                    <select id="setTheme" class="form-control">
                      <option value="light" ${s.theme === 'light' ? 'selected' : ''}>روشن (پیش‌فرض سازمانی مدیرا)</option>
                      <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>تیره (Dark Mode)</option>
                      <option value="system" ${s.theme === 'system' ? 'selected' : ''}>هماهنگ با سیستم‌عامل</option>
                    </select>
                  </div>
                </div>
                <div style="margin-top:16px;">
                  <button type="button" class="btn btn-teal" onclick="Actions.saveGeneralSettings()">ذخیره و اعمال تنظیمات</button>
                </div>
              </div>
            `
          );
        },

        settingsBackup() {
          const root = document.getElementById('mainContent');
          const storedBackups = BackupManager.listBackups();

          root.innerHTML = UI.pageShell(
            'پشتیبان‌گیری و بازیابی اطلاعات',
            'ایجاد و بازیابی فایل پشتیبان فشرده شامل تمامی اطلاعات مدیرا',
            `
              <div class="dash-two-col">
                <div class="card">
                  <h3 style="font-size:15px;font-weight:800;margin-bottom:10px;">۱. ایجاد فایل پشتیبان</h3>
                  <p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:14px;">
                    با زدن دکمه زیر، یک فایل JSON استاندارد شامل تمامی ساختمان‌ها، واحدها، اسناد مالی، دفتر اصلاحات و ضمائم ایجاد شده و هم در پوشه داخلی Backup برنامه ثبت می‌شود و هم روی دستگاه شما دانلود می‌گردد.
                  </p>
                  <button type="button" class="btn btn-teal" onclick="BackupManager.createBackup()">💾 ایجاد و دانلود فایل پشتیبان</button>
                </div>

                <div class="card">
                  <h3 style="font-size:15px;font-weight:800;margin-bottom:10px;">۲. بازیابی از فایل پشتیبان موجود در سیستم</h3>
                  <p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:12px;">
                    فایل ZIP پشتیبان را انتخاب کنید. پیش از جایگزینی داده‌ها، از شما تأیید گرفته می‌شود.
                  </p>
                  <input type="file" id="restoreJsonFile" accept=".zip,application/zip" class="form-control" style="margin-bottom:10px;" />
                  <button type="button" class="btn btn-primary" onclick="BackupManager.restoreFromInputFile()">📂 بازیابی فایل پشتیبان</button>
                </div>
              </div>

              <div class="card">
                <h3 style="font-size:15px;font-weight:800;margin-bottom:10px;">۳. لیست نسخه‌های پشتیبان ذخیره‌شده در پوشه داخلی Backup</h3>
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ردیف</th>
                        <th>نام فایل پشتیبان</th>
                        <th>تاریخ و ساعت تهیه</th>
                        <th>تعداد ساختمان</th>
                        <th class="no-print">عملیات</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${storedBackups.length === 0
                        ? `<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--text-muted);">هنوز نسخه پشتیبانی در پوشه داخلی ثبت نشده است.</td></tr>`
                        : storedBackups.map((bk, idx) => `
                            <tr>
                              <td>${Num.format(idx + 1)}</td>
                              <td><strong>${UI.esc(bk.fileName)}</strong></td>
                              <td>${Num.formatText(bk.date)} — ${Num.formatText(bk.time)}</td>
                              <td>${Num.format(bk.buildingsCount || 0)} ساختمان</td>
                              <td class="no-print">
                                <div style="display:flex;gap:6px;">
                                  <button type="button" class="btn btn-teal btn-sm" onclick="BackupManager.restoreFromFolder('${bk.id}')">بازیابی این نسخه</button>
                                  <button type="button" class="btn btn-danger btn-sm" onclick="BackupManager.deleteStoredBackup('${bk.id}')">حذف</button>
                                </div>
                              </td>
                            </tr>
                          `).join('')
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            `
          );
        },

        settingsSample() {
          const root = document.getElementById('mainContent');
          const hasSampleData = DB.state.buildings.some(b => b.isSample === true);
          const hasRealData = DB.state.buildings.some(b => !b.isSample);

          root.innerHTML = UI.pageShell(
            'مدیریت داده‌های نمونه و راه‌اندازی تمیز',
            'بارگذاری اختیاری داده‌های نمونه جامع (۲ ساختمان مستقل ۴ و ۶ واحدی با تنوع کامل اسناد مالی و تسهیم هزینه) یا پاک‌سازی مجزای داده‌های نمونه',
            `
              <div class="card" style="max-width:780px;">
                <h3 style="font-size:15px;font-weight:800;margin-bottom:8px;">وضعیت داده‌های نمونه در سیستم</h3>
                <p style="font-size:13px;color:var(--text-secondary);margin-bottom:10px;">
                  داده‌های نمونه شامل <strong>۲ ساختمان مستقل</strong> (مجتمع مسکونی نگین ۴ واحدی و ساختمان اداری و تجاری پارس ۶ واحدی) به همراه اطلاعات مالی کامل از <strong>فروردین تا آذر</strong>، انواع اسناد، شارژ متناسب با متراژ، هزینه‌های جاری با تسهیم مساوی/متراژ/نفرات، هزینه‌های سرمایه‌ای، ترکیب واحدهای مالک‌نشین و مستأجرنشین، صندوق ذخیره، پرداخت پیمانکاران و گردش حساب‌ها هستند.
                </p>
                <div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-color);margin-bottom:16px;font-size:12.5px;">
                  <div>• وضعیت داده‌های نمونه: <strong>${hasSampleData ? 'بارگذاری شده (قابل تشخیص و جداسازی)' : 'خالی / بارگذاری نشده'}</strong></div>
                  <div>• اطلاعات واقعی ثبت‌شده توسط کاربر: <strong>${hasRealData ? 'موجود (محفوظ و جدا از داده‌های نمونه)' : 'بدون داده واقعی'}</strong></div>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-teal" onclick="SampleData.confirmLoadSample()">بارگذاری داده‌های نمونه (۲ ساختمان جامع)</button>
                  <button type="button" class="btn btn-outline" onclick="SampleData.confirmRemoveOnlySample()">حذف فقط داده‌های نمونه (حفظ اطلاعات واقعی)</button>
                  <button type="button" class="btn btn-danger" onclick="SampleData.confirmResetAll()">پاک‌سازی کامل پایگاه داده (شروع از صفر)</button>
                </div>
              </div>
            `
          );
        }
      };

      /* ======================================================================
         ۱۰. فرم‌ها، کارتکس‌ها و پنجره‌های نمایش اسناد (Modals)
         ====================================================================== */
      const Modals = {
        buildingForm(id = null) {
          const b = id ? DB.state.buildings.find(x => x.id === id) : null;
          UI.openModal(b ? `ویرایش ساختمان: ${b.name}` : 'افزودن ساختمان جدید', `
            <div class="form-grid">
              <div class="form-group">
                <label>نام ساختمان / مجتمع *</label>
                <input type="text" id="mBldName" class="form-control" value="${UI.esc(b?.name || '')}" placeholder="مثال: برج مسکونی نگین" />
              </div>
              <div class="form-group">
                <label>نوع کاربری ساختمان</label>
                <select id="mBldType" class="form-control">
                  <option value="مسکونی" ${b?.type === 'مسکونی' ? 'selected' : ''}>مسکونی</option>
                  <option value="اداری" ${b?.type === 'اداری' ? 'selected' : ''}>اداری</option>
                  <option value="تجاری" ${b?.type === 'تجاری' ? 'selected' : ''}>تجاری</option>
                  <option value="ترکیبی (مسکونی-تجاری)" ${b?.type === 'ترکیبی (مسکونی-تجاری)' ? 'selected' : ''}>ترکیبی (مسکونی-تجاری)</option>
                </select>
              </div>
              <div class="form-group">
                <label>تعداد طبقات</label>
                <input type="text" id="mBldFloors" class="form-control" value="${Num.format(b?.floors || 5)}" />
              </div>
              <div class="form-group">
                <label>تعداد کل واحدها</label>
                <input type="text" id="mBldUnits" class="form-control" value="${Num.format(b?.totalUnits || 10)}" />
              </div>
              <div class="form-group">
                <label>تاریخ شروع دوره مالی *</label>
                ${Jalali.renderField('mBldStart', b?.startDate || `${Jalali.todayParts().jy}/01/01`, true)}
              </div>
              <div class="form-group">
                <label>نشانی ساختمان</label>
                <input type="text" id="mBldAddr" class="form-control" value="${UI.esc(b?.address || '')}" />
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveBuilding('${id || ''}')">ذخیره ساختمان</button>
          `);
        },

        unitForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const u = id ? DB.state.units.find(x => x.id === id) : null;
          const persons = DB.forBuilding('persons');
          const owners = persons.filter(p => p.role === 'مالک');
          const tenants = persons.filter(p => p.role === 'مستأجر');
          const hasOpeningAmt = Number(u?.openingAmount || 0) > 0;
          const openingStatusVal = hasOpeningAmt ? (u?.openingType || '') : (u?.openingType || '');

          UI.openModal(u ? `ویرایش واحد ${Num.formatText(u.unitNumber)}` : 'افزودن واحد جدید', `
            <div class="form-grid">
              <div class="form-group">
                <label>شماره / نام واحد *</label>
                <input type="text" id="mUnitNo" class="form-control" value="${Num.formatText(u?.unitNumber || '')}" placeholder="مثال: ۱۰۱ یا ۱" />
              </div>
              <div class="form-group">
                <label>طبقه</label>
                <input type="text" id="mUnitFloor" class="form-control" value="${Num.format(u?.floor || 1)}" />
              </div>
              <div class="form-group">
                <label>متراژ زیربنا (متر مربع) *</label>
                <input type="text" id="mUnitArea" class="form-control" value="${Num.format(u?.area || 100)}" />
              </div>
              <div class="form-group">
                <label>تعداد ساکنان</label>
                <input type="text" id="mUnitRes" class="form-control" value="${Num.format(u?.residentsCount || 2)}" />
              </div>
              <div class="form-group">
                <label>تعداد پارکینگ اختصاصی واحد</label>
                <input type="text" id="mUnitParking" class="form-control" value="${Num.format(u?.parkingCount ?? 0)}" placeholder="در صورت نداشتن پارکینگ عدد صفر" />
              </div>
              <div class="form-group">
                <label>مالک واحد</label>
                <select id="mUnitOwner" class="form-control">
                  <option value="">-- انتخاب مالک --</option>
                  ${owners.map(o => `<option value="${o.id}" ${u?.ownerId === o.id ? 'selected' : ''}>${UI.esc(o.fullName)} (${UI.esc(o.recordCode || '')})</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>مستأجر (در صورت وجود)</label>
                <select id="mUnitTenant" class="form-control">
                  <option value="">-- بدون مستأجر / مالک ساکن است --</option>
                  ${tenants.map(t => `<option value="${t.id}" ${u?.tenantId === t.id ? 'selected' : ''}>${UI.esc(t.fullName)} (${UI.esc(t.recordCode || '')})</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>مبلغ مانده افتتاحیه</label>
                ${Num.renderMoneyInput('mUnitOpenAmt', u?.openingAmount || 0)}
              </div>
              <div class="form-group">
                <label>وضعیت مانده افتتاحیه</label>
                <select id="mUnitOpenType" class="form-control">
                  <option value="">-- انتخاب وضعیت مانده افتتاحیه --</option>
                  <option value="debtor" ${openingStatusVal === 'debtor' ? 'selected' : ''}>بدهکار (بدهی انتقال‌یافته از قبل)</option>
                  <option value="creditor" ${openingStatusVal === 'creditor' ? 'selected' : ''}>بستانکار (پیش‌پرداخت از قبل)</option>
                </select>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveUnit('${id || ''}')">ذخیره واحد</button>
          `);
        },

        unitLedger(unitId) {
          const u = DB.state.units.find(x => x.id === unitId);
          if (!u) return;
          const b = DB.state.buildings.find(x => x.id === u.buildingId);
          const owner = DB.state.persons.find(p => p.id === u.ownerId);
          const tenant = DB.state.persons.find(p => p.id === u.tenantId);
          const ledgers = {
            charge: { title: 'کارتکس مالی جاری (<strong>ساکن</strong> واحد)', shortTitle: 'کارتکس مالی جاری (ساکن واحد)', data: FinanceEngine.getUnitLedger(unitId), balanceMode: 'debit', color: 'green-one' },
            current: { title: 'کارتکس تسهیم هزینه های جاری (<strong>ساکن</strong> واحد)', shortTitle: 'تسهیم هزینه های جاری (ساکن واحد)', data: FinanceEngine.getCurrentCostLedger(unitId), balanceMode: 'credit', color: 'green-two' },
            capital: { title: 'کارتکس مالی غیرجاری (<strong>مالک</strong> واحد)', shortTitle: 'کارتکس مالی غیرجاری (مالک واحد)', data: FinanceEngine.getCapitalLedger(unitId), balanceMode: 'debit', color: 'blue-one' },
            capitalCost: { title: 'کارتکس تسهیم هزینه های غیرجاری (<strong>مالک</strong> واحد)', shortTitle: 'تسهیم هزینه های غیرجاری (مالک واحد)', data: FinanceEngine.getNonCurrentCostLedger(unitId), balanceMode: 'credit', color: 'blue-two' }
          };
          let selectedLedger = 'charge'; // کارتکس مالی جاری (۱) به‌صورت پیش‌فرض نمایش داده شود.
          const balanceLabel = (item, value, compact = false) => {
            value = Number(value || 0);
            if (!value) return compact ? '۰' : 'تسویه';
            const isDebit = item.balanceMode === 'debit' ? value > 0 : value < 0;
            return `${Num.money(Math.abs(value))}${compact ? '' : (isDebit ? ' (بدهکار)' : ' (بستانکار)')}`;
          };
          // مانده خالص تجمیعی: بدهکار مثبت و بستانکار منفی در جمع کل لحاظ می‌شود.
          const totalBalance = Object.values(ledgers).reduce((sum, item) => sum + (item.balanceMode === 'debit' ? 1 : -1) * Number(item.data.balance || 0), 0);
          const renderLedgerTable = (item, compact = false) => {
            const fromD = document.getElementById('ulFromDate')?.value || '';
            const toD = document.getElementById('ulToDate')?.value || '';
            const rows = (item.data.rows || []).filter(r => r.isOpening || Jalali.isInRange(r.date, fromD, toD));
            let sDeb = 0, sCred = 0, realRowNo = 0;
            const tbodyHtml = rows.length === 0
              ? `<tr><td colspan="8" style="text-align:center;padding:18px;color:var(--text-muted);">گردشی در این کارتکس و بازه ثبت نشده است.</td></tr>`
              : rows.map(r => {
                  sDeb += Number(r.debit || 0); sCred += Number(r.credit || 0);
                  const isOp = r.isOpening === true; if (!isOp) realRowNo += 1;
                  let balTxt = `<span class="amt-settled-green">تسویه</span>`;
                  if (r.balance > 0) balTxt = `<span class="amt-debtor-black">${Num.money(Math.abs(r.balance))} (${item.balanceMode === 'credit' ? 'بستانکار' : 'بدهکار'})</span>`;
                  else if (r.balance < 0) balTxt = `<span class="amt-creditor-red">${Num.money(Math.abs(r.balance))} (${item.balanceMode === 'credit' ? 'بدهکار' : 'بستانکار'})</span>`;
                  return `<tr style="${isOp ? 'background:var(--bg-subtle);font-weight:700;' : ''}">
                    <td>${isOp ? '-' : Num.format(realRowNo)}</td><td>${isOp ? '-' : Num.formatText(r.date)}</td>
                    <td>${isOp ? '-' : `<span class="rec-code-badge">${UI.esc(r.docCode || '-')}</span>`}</td>
                    <td><strong>${UI.esc(r.type)}</strong></td><td>${UI.esc(r.desc)}</td>
                    <td>${r.debit > 0 ? Num.money(r.debit) : '-'}</td><td style="color:var(--success);">${r.credit > 0 ? Num.money(r.credit) : '-'}</td><td>${balTxt}</td>
                  </tr>`;
                }).join('');
            const finalBal = Number(item.data.balance || 0);
            const finalBalHtml = finalBal === 0 ? `<span class="amt-settled-green">تسویه</span>` : `<span class="${finalBal > 0 ? (item.balanceMode === 'credit' ? 'amt-debtor-black' : 'amt-debtor-black') : 'amt-creditor-red'}">${balanceLabel(item, finalBal)}</span>`;
            return `<section class="ul-ledger-report ul-ledger-report-${item.color} ${compact ? 'ul-ledger-report-compact' : ''}">
              <div class="ul-ledger-report-title">${item.title}</div>
              <div class="table-wrap"><table><thead><tr><th>ردیف</th><th>تاریخ</th><th>شماره سند</th><th>نوع سند</th><th>شرح</th><th>بدهکار</th><th>بستانکار</th><th>مانده</th></tr></thead>
              <tbody>${tbodyHtml}</tbody><tfoot><tr><td colspan="5">جمع گردش بازه و مانده نهایی کارتکس</td><td>${Num.money(sDeb)}</td><td style="color:var(--success);">${Num.money(sCred)}</td><td>${finalBalHtml}</td></tr></tfoot></table></div></section>`;
          };
          const renderDashboard = () => {
            const cards = [
              { key: 'all', title: 'همه کارتکس ها', value: totalBalance, mode: totalBalance >= 0 ? 'debit' : 'credit', color: 'all' },
              ...Object.entries(ledgers).map(([key, item]) => ({ key, title: item.shortTitle, value: item.data.balance, mode: item.balanceMode, color: item.color }))
            ];
            return `<div class="ul-ledger-dashboard" role="tablist" aria-label="خلاصه و انتخاب کارتکس مالی">
              ${cards.map(card => {
                const value = Number(card.value || 0);
                const isDebit = value !== 0 && (card.mode === 'debit' ? value > 0 : value < 0);
                const state = value === 0 ? 'تسویه' : (isDebit ? 'بدهکار' : 'بستانکار');
                const stateClass = value === 0 ? 'settled' : (isDebit ? 'debtor' : 'creditor');
                return `<button type="button" class="ul-ledger-tab ul-ledger-tab-${card.color} ${selectedLedger === card.key ? 'active' : ''}" role="tab" aria-selected="${selectedLedger === card.key ? 'true' : 'false'}" onclick="Modals._ulSelect('${card.key}')">
                  <span class="ul-ledger-tab-title">${card.title}</span><span class="ul-ledger-tab-summary"><strong class="ul-ledger-tab-value ${stateClass}">${Num.money(Math.abs(value))}</strong><em class="ul-ledger-tab-state ${stateClass}">${state}</em></span>
                </button>`;
              }).join('')}
            </div>`;
          };
          const renderContent = () => {
            const box = document.getElementById('ulBodyBox');
            if (!box) return;
            const dashboard = renderDashboard();
            if (selectedLedger === 'all') {
              box.innerHTML = dashboard + `<div class="ul-ledger-all-grid">${Object.values(ledgers).map(item => renderLedgerTable(item, true)).join('')}</div>`;
            } else {
              box.innerHTML = dashboard + renderLedgerTable(ledgers[selectedLedger]);
            }
          };
          UI.openModal(`کارتکس مالی واحد ${Num.formatText(u.unitNumber)}`, `
            ${UI.renderUnifiedPrintHeader(b, `کارتکس مالی واحد ${Num.formatText(u.unitNumber)}`, [
              `واحد: <strong>${Num.formatText(u.unitNumber)}</strong> (${Num.format(u.area)} متر)`,
              `مالک: <strong>${UI.esc(owner?.fullName || '-')}</strong>`, `مستأجر: <strong>${UI.esc(tenant?.fullName || '-')}</strong>`
            ])}
            <div class="no-print" style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin:12px 0;">
              ${Jalali.renderRangeFilter('ul', 'Modals._ulRender')}
            </div><div id="ulBodyBox" style="margin-top:10px;"></div>
          `, `<button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ کارتکس</button><button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>`, true);
          this._ulSelect = key => { if (!ledgers[key] && key !== 'all') return; selectedLedger = key; renderContent(); };
          this._ulRender = renderContent;
          Jalali.bindRangeEvents('ul', renderContent);
          renderContent();
        },

        personForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const p = id ? DB.state.persons.find(x => x.id === id) : null;
          const units = DB.forBuilding('units');

          UI.openModal(p ? `ویرایش: ${p.fullName}` : 'افزودن مالک یا مستأجر', `
            <div class="form-grid">
              <div class="form-group">
                <label>نام و نام خانوادگی *</label>
                <input type="text" id="mPrsName" class="form-control" value="${UI.esc(p?.fullName || '')}" />
              </div>
              <div class="form-group">
                <label>نقش در ساختمان</label>
                <select id="mPrsRole" class="form-control">
                  <option value="مالک" ${p?.role === 'مالک' ? 'selected' : ''}>مالک</option>
                  <option value="مستأجر" ${p?.role === 'مستأجر' ? 'selected' : ''}>مستأجر</option>
                </select>
              </div>
              <div class="form-group">
                <label>واحد مرتبط</label>
                <select id="mPrsUnit" class="form-control">
                  <option value="">-- انتخاب واحد --</option>
                  ${units.map(u => `<option value="${u.id}" ${p?.unitId === u.id ? 'selected' : ''}>واحد ${Num.formatText(u.unitNumber)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>شماره موبایل</label>
                <input type="text" id="mPrsMobile" class="form-control" value="${Num.formatText(p?.mobile || '')}" />
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.savePerson('${id || ''}')">ذخیره اطلاعات</button>
          `);
        },

        contractorForm(id = null) {
          const c = id ? DB.state.contractors.find(x => x.id === id) : null;
          const hasOpeningAmt = Number(c?.openingAmount || 0) > 0;
          const openingStatusVal = hasOpeningAmt ? (c?.openingType || '') : (c?.openingType || '');

          UI.openModal(c ? `ویرایش پیمانکار: ${c.name}` : 'افزودن پیمانکار / فروشنده', `
            <div class="form-grid">
              <div class="form-group">
                <label>نام پیمانکار / شرکت / فروشگاه *</label>
                <input type="text" id="mConName" class="form-control" value="${UI.esc(c?.name || '')}" />
              </div>
              <div class="form-group">
                <label>نوع خدمات / فعالیت</label>
                <input type="text" id="mConAct" class="form-control" value="${UI.esc(c?.activity || '')}" placeholder="مثال: سرویس آسانسور، تأسیسات، نظافت" />
              </div>
              <div class="form-group">
                <label>شماره تماس</label>
                <input type="text" id="mConMobile" class="form-control" value="${Num.formatText(c?.mobile || '')}" />
              </div>
              <div class="form-group">
                <label>شماره کارت / شبا</label>
                <input type="text" id="mConCard" class="form-control" value="${Num.formatText(c?.cardNo || '')}" />
              </div>
              <div class="form-group">
                <label>مبلغ مانده افتتاحیه</label>
                ${Num.renderMoneyInput('mConOpenAmt', c?.openingAmount || 0)}
              </div>
              <div class="form-group">
                <label>وضعیت مانده افتتاحیه</label>
                <select id="mConOpenType" class="form-control">
                  <option value="">-- انتخاب وضعیت مانده افتتاحیه --</option>
                  <option value="creditor" ${openingStatusVal === 'creditor' ? 'selected' : ''}>بستانکار (طلب پیمانکار از ساختمان)</option>
                  <option value="debtor" ${openingStatusVal === 'debtor' ? 'selected' : ''}>بدهکار (پیش‌پرداخت / بدهی پیمانکار)</option>
                </select>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveContractor('${id || ''}')">ذخیره پیمانکار</button>
          `);
        },

        contractorLedger(contractorId) {
          const b = DB.activeBuilding();
          if (!b) return;
          const c = DB.state.contractors.find(x => x.id === contractorId);
          if (!c) return;
          const ledger = FinanceEngine.getContractorLedger(contractorId, b.id);

          const renderInner = () => {
            const fromD = document.getElementById('clFromDate')?.value || '';
            const toD = document.getElementById('clToDate')?.value || '';
            const rows = ledger.rows.filter(r => r.isOpening || Jalali.isInRange(r.date, fromD, toD));
            let sDeb = 0, sCred = 0, realRowNo = 0;

            const finalBalHtml = ledger.balance > 0
              ? `<span style="color:var(--text);">${Num.money(ledger.balance)} (بستانکار)</span>`
              : (ledger.balance < 0
                  ? `<span style="color:var(--danger);">${Num.money(ledger.balance)} (بدهکار)</span>`
                  : `<span class="amt-settled-green">تسویه</span>`);

            document.getElementById('clBodyBox').innerHTML = `
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>تاریخ</th>
                      <th>شماره سند</th>
                      <th>نوع سند</th>
                      <th>شرح</th>
                      <th>بدهکار</th>
                      <th>بستانکار</th>
                      <th>مانده</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows.length === 0
                      ? `<tr><td colspan="8" style="text-align:center;padding:18px;color:var(--text-muted);">گردشی ثبت نشده است.</td></tr>`
                      : rows.map(r => {
                          sDeb += r.debit; sCred += r.credit;
                          const isOp = r.isOpening === true;
                          if (!isOp) realRowNo += 1;

                          let balHtml = `<span class="amt-settled-green">تسویه</span>`;
                          if (r.balance > 0) balHtml = `<span style="color:var(--text);">${Num.money(r.balance)} (بستانکار)</span>`;
                          else if (r.balance < 0) balHtml = `<span style="color:var(--danger);">${Num.money(r.balance)} (بدهکار)</span>`;

                          return `
                            <tr style="${isOp ? 'background:var(--bg-subtle);font-weight:700;' : ''}">
                              <td>${isOp ? '-' : Num.format(realRowNo)}</td>
                              <td>${isOp ? '-' : Num.formatText(r.date)}</td>
                              <td>${isOp ? '-' : `<span class="rec-code-badge">${UI.esc(r.docCode || '-')}</span>`}</td>
                              <td><strong>${UI.esc(r.type)}</strong></td>
                              <td>${UI.esc(r.desc)}</td>
                              <td>${r.debit > 0 ? Num.money(r.debit) : '-'}</td>
                              <td>${r.credit > 0 ? Num.money(r.credit) : '-'}</td>
                              <td>${balHtml}</td>
                            </tr>
                          `;
                        }).join('')
                    }
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colspan="5">جمع گردش بازه و مانده نهایی پیمانکار</td>
                      <td>${Num.money(sDeb)}</td>
                      <td>${Num.money(sCred)}</td>
                      <td>${finalBalHtml}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            `;
          };

          UI.openModal(`کارتکس مالی پیمانکار: ${c.name}`, `
            ${UI.renderUnifiedPrintHeader(
              b,
              `کارتکس مالی پیمانکار: ${c.name}`,
              [
                `پیمانکار / فروشنده: <strong>${UI.esc(c.name)}</strong>`,
                `زمینه فعالیت: <strong>${UI.esc(c.activity || '-')}</strong>`,
                `تلفن تماس: <strong>${Num.formatText(c.mobile || '-')}</strong>`
              ]
            )}
            <div class="no-print" style="margin:12px 0;">
              ${Jalali.renderRangeFilter('cl', 'Modals._clRender')}
            </div>
            <div id="clBodyBox" style="margin-top:10px;"></div>
          `, `
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ کارتکس</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `, true);

          Jalali.bindRangeEvents('cl', renderInner);
          this._clRender = renderInner;
          renderInner();
        },

        accountForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const a = id ? DB.state.accounts.find(x => x.id === id) : null;

          UI.openModal(a ? `ویرایش حساب: ${a.name}` : 'افزودن حساب بانکی یا صندوق', `
            <div class="form-grid">
              <div class="form-group">
                <label>نوع حساب *</label>
                <select id="mAccType" class="form-control">
                  <option value="bank" ${a?.type !== 'cash' ? 'selected' : ''}>حساب بانکی</option>
                  <option value="cash" ${a?.type === 'cash' ? 'selected' : ''}>صندوق نقدی ساختمان</option>
                </select>
              </div>
              <div class="form-group">
                <label>عنوان حساب / صندوق *</label>
                <input type="text" id="mAccName" class="form-control" value="${UI.esc(a?.name || '')}" placeholder="مثال: حساب جاری بانک ملت - شارژ" />
              </div>
              <div class="form-group">
                <label>نام بانک (در صورت بانکی بودن)</label>
                <input type="text" id="mAccBank" class="form-control" value="${UI.esc(a?.bankName || '')}" />
              </div>
              <div class="form-group">
                <label>شماره حساب / کارت / شبا</label>
                <input type="text" id="mAccNo" class="form-control" value="${Num.formatText(a?.accountNo || '')}" />
              </div>
              <div class="form-group">
                <label>موجودی اولیه (افتتاحیه)</label>
                ${Num.renderMoneyInput('mAccOpenBal', a?.openingBalance || 0)}
              </div>
              <div class="form-group">
                <label>تاریخ افتتاحیه</label>
                ${Jalali.renderField('mAccOpenDate', a?.openingDate || b.startDate || Jalali.todayStr())}
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveAccount('${id || ''}')">ذخیره حساب</button>
          `);
        },

        accountLedger(accountId) {
          const acc = DB.state.accounts.find(a => a.id === accountId);
          if (!acc) return;
          const b = DB.state.buildings.find(x => x.id === acc.buildingId);
          const ledger = FinanceEngine.getAccountLedger(accountId);

          const renderInner = () => {
            const fromD = document.getElementById('alFromDate')?.value || '';
            const toD = document.getElementById('alToDate')?.value || '';
            const rows = ledger.rows.filter(r => r.isOpening || Jalali.isInRange(r.date, fromD, toD));
            let sDep = 0, sWit = 0, realRowNo = 0;

            document.getElementById('alBodyBox').innerHTML = `
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>تاریخ</th>
                      <th>شماره سند</th>
                      <th>نوع سند</th>
                      <th>شرح</th>
                      <th>واریز</th>
                      <th>برداشت</th>
                      <th>مانده</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows.length === 0
                      ? `<tr><td colspan="8" style="text-align:center;padding:18px;color:var(--text-muted);">گردشی ثبت نشده است.</td></tr>`
                      : rows.map(r => {
                          sDep += r.deposit; sWit += r.withdraw;
                          const isOp = r.isOpening === true;
                          if (!isOp) realRowNo += 1;
                          return `
                            <tr style="${isOp ? 'background:var(--bg-subtle);font-weight:700;' : ''}">
                              <td>${isOp ? '-' : Num.format(realRowNo)}</td>
                              <td>${isOp ? '-' : Num.formatText(r.date)}</td>
                              <td>${isOp ? '-' : `<span class="rec-code-badge">${UI.esc(r.docCode || '-')}</span>`}</td>
                              <td><strong>${UI.esc(r.type)}</strong></td>
                              <td>${UI.esc(r.desc)}</td>
                              <td style="color:var(--success);">${r.deposit > 0 ? Num.money(r.deposit) : '-'}</td>
                              <td style="color:var(--danger);">${r.withdraw > 0 ? Num.money(r.withdraw) : '-'}</td>
                              <td><strong style="color:${r.balance < 0 ? 'var(--danger)' : 'var(--text)'};" dir="rtl">${r.balance < 0 ? `−${Num.money(Math.abs(r.balance))}` : Num.money(r.balance)}</strong></td>
                            </tr>
                          `;
                        }).join('')
                    }
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colspan="5">جمع گردش بازه و موجودی نهایی حساب</td>
                      <td style="color:var(--success);">${Num.money(sDep)}</td>
                      <td style="color:var(--danger);">${Num.money(sWit)}</td>
                      <td><strong style="color:${ledger.balance < 0 ? 'var(--danger)' : 'var(--text)'};" dir="rtl">${ledger.balance < 0 ? `−${Num.money(Math.abs(ledger.balance))}` : Num.money(ledger.balance)}</strong></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            `;
          };

          UI.openModal(`کارتکس گردش ${acc.name}`, `
            ${UI.renderUnifiedPrintHeader(
              b,
              `کارتکس گردش حساب / صندوق: ${acc.name}`,
              [
                `عنوان حساب: <strong>${UI.esc(acc.name)}</strong>`,
                `بانک / شماره: <strong>${UI.esc(acc.bankName || 'صندوق')} ${acc.accountNo ? `(${Num.formatText(acc.accountNo)})` : ''}</strong>`
              ]
            )}
            <div class="no-print" style="margin:12px 0;">
              ${Jalali.renderRangeFilter('al', 'Modals._alRender')}
            </div>
            <div id="alBodyBox" style="margin-top:10px;"></div>
          `, `
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ کارتکس</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `, true);

          Jalali.bindRangeEvents('al', renderInner);
          this._alRender = renderInner;
          renderInner();
        },

        expenseGroupDetail(id) {
          const g = DB.state.expenseGroups.find(x => x.id === id);
          if (!g) return;
          const heads = DB.state.expenseHeads.filter(h => h.groupId === id);
          UI.openModal('مشاهده گروه هزینه', `
            <div class="card" style="padding:14px;">
              <div class="form-grid">
                <div><strong>کد گروه:</strong> ${Num.formatText(g.code)}</div>
                <div><strong>وضعیت:</strong> ${g.active === false ? 'غیرفعال' : 'فعال'}</div>
                <div style="grid-column:1/-1;"><strong>عنوان:</strong> ${UI.esc(g.title)}</div>
                <div><strong>ماهیت:</strong> ${g.categoryType === 'non_current' ? 'غیرجاری / سرمایه‌ای' : 'جاری'}</div>
                <div><strong>تعداد سرفصل:</strong> ${Num.format(heads.length)}</div>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
            <button type="button" class="btn btn-yellow" onclick="UI.closeModal();Modals.expenseGroupForm('${id}')">ویرایش</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal();Actions.toggleExpenseGroup('${id}')">${g.active === false ? 'فعال‌سازی مجدد' : 'غیرفعال‌سازی'}</button>
            <button type="button" class="btn btn-danger" onclick="UI.closeModal();Actions.deleteExpenseGroupSafe('${id}')">حذف</button>
          `);
        },

        expenseHeadDetail(id) {
          const h = DB.state.expenseHeads.find(x => x.id === id);
          if (!h) return;
          const g = DB.state.expenseGroups.find(x => x.id === h.groupId);
          const method = h.defaultAllocationMethod === 'area' ? 'بر اساس متراژ' : h.defaultAllocationMethod === 'residents' ? 'بر اساس تعداد ساکنان' : h.defaultAllocationMethod === 'parking' ? 'بر اساس تعداد پارکینگ' : 'مساوی بین واحدها';
          const responsible = h.defaultResponsibleType === 'owner' ? 'مالک' : 'ساکن واحد (مستأجر؛ در نبود مستأجر مالک)';
          UI.openModal('مشاهده سرفصل هزینه', `
            <div class="card" style="padding:14px;">
              <div class="form-grid">
                <div><strong>کد سرفصل:</strong> ${Num.formatText(h.code)}</div>
                <div><strong>وضعیت:</strong> ${h.active === false ? 'غیرفعال' : 'فعال'}</div>
                <div style="grid-column:1/-1;"><strong>عنوان:</strong> ${UI.esc(h.title)}</div>
                <div style="grid-column:1/-1;"><strong>گروه هزینه:</strong> ${Num.formatText(g?.code || '')} — ${UI.esc(g?.title || '-')}</div>
                <div><strong>روش تسهیم پیش‌فرض:</strong> ${method}</div>
                <div><strong>مسئول پرداخت پیش‌فرض:</strong> ${responsible}</div>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
            <button type="button" class="btn btn-yellow" onclick="UI.closeModal();Modals.expenseHeadForm('${id}')">ویرایش</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal();Actions.toggleExpenseHead('${id}')">${h.active === false ? 'فعال‌سازی مجدد' : 'غیرفعال‌سازی'}</button>
            <button type="button" class="btn btn-danger" onclick="UI.closeModal();Actions.deleteExpenseHeadSafe('${id}')">حذف</button>
          `);
        },

        expenseCodingBulkImport() {
          UI.openModal('ورود گروهی کدینگ هزینه از اکسل', `
            <style>
              .ec-bulk-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
              .ec-bulk-panel{border:1px solid var(--border-color);border-radius:10px;padding:12px;min-width:0}
              .ec-bulk-panel h4{font-size:14px;margin:0 0 7px;color:var(--text)}
              .ec-bulk-panel textarea{width:100%;min-height:145px;resize:vertical;direction:ltr;text-align:left;font:12px/1.7 ui-monospace,Consolas,monospace;white-space:pre}.ec-bulk-preview{max-height:120px;overflow:auto;margin-top:8px}.ec-bulk-preview table{width:100%;border-collapse:collapse;font-size:10px}.ec-bulk-preview td{border:1px solid var(--border-color);padding:4px 5px;white-space:nowrap}
              .ec-bulk-help{font-size:11.5px;color:var(--text-muted);line-height:1.8;margin:6px 0 9px}
              .ec-bulk-codes{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
              .ec-bulk-codes span{background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:6px;padding:4px 7px;font-size:11px}
              @media(max-width:760px){.ec-bulk-grid{grid-template-columns:1fr}}
          
  

    /* Modira v38: compact file-folder ledger tabs and pastel report surfaces */
    .ul-ledger-dashboard {
      display:flex;align-items:flex-end;gap:5px;margin:14px 0 0;padding:0 8px;
      direction:rtl;border-bottom:1px solid var(--border-color);flex-wrap:nowrap;
    }
    .ul-ledger-tab {
      position:relative;flex:1 1 0;min-width:0;min-height:0;height:54px;padding:6px 8px 7px;
      display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
      border:1px solid rgba(255,255,255,.58);border-bottom:0;border-radius:10px 10px 0 0;
      color:#fff;text-align:center;cursor:pointer;font:inherit;line-height:1.15;
      backdrop-filter:blur(13px) saturate(150%);-webkit-backdrop-filter:blur(13px) saturate(150%);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.38),0 -2px 8px rgba(15,23,42,.07);
      transition:height .16s ease,transform .16s ease,filter .16s ease;
    }
    .ul-ledger-tab:hover { filter:saturate(1.12);transform:translateY(-2px); }
    .ul-ledger-tab.active { height:61px;margin-bottom:-1px;z-index:2;border-bottom:1px solid var(--bg-card);color:var(--text);box-shadow:0 -4px 12px rgba(15,23,42,.10),inset 0 1px 0 rgba(255,255,255,.55); }
    .ul-ledger-tab-title { display:block;width:100%;font-size:clamp(12px,1.02vw,14px);font-weight:950;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis; }
    .ul-ledger-tab-summary { display:flex;align-items:center;justify-content:center;gap:5px;width:100%;max-width:100%;padding-top:4px;margin-top:2px;border-top:1px solid rgba(255,255,255,.58);white-space:nowrap;direction:rtl; }
    .ul-ledger-tab-value { display:inline;font-size:clamp(11px,1.02vw,14px);font-weight:900;line-height:1.2;direction:rtl;overflow:hidden;text-overflow:ellipsis;text-shadow:none; }
    .ul-ledger-tab-value.creditor { color:#c62828 !important; }
    .ul-ledger-tab-value.debtor { color:#111827 !important; }
    .ul-ledger-tab-value.settled { color:#087f5b !important; }
    .ul-ledger-tab-state { display:inline;font-style:normal;font-size:clamp(10px,.82vw,11px);font-weight:900;line-height:1.2; }
    .ul-ledger-tab-state.debtor { color:#111827; }
    .ul-ledger-tab-state.creditor { color:#c62828; }
    .ul-ledger-tab-state.settled { color:#087f5b; }
    .ul-ledger-tab-all.active { background:linear-gradient(135deg,rgba(34,55,95,.98),rgba(75,93,145,.92));color:#fff; }
    .ul-ledger-all-grid { display:flex;flex-direction:column;gap:12px;align-items:stretch;padding:13px 10px;border:1px solid var(--border-color);border-top:0;border-radius:0 0 12px 12px;background:var(--bg-card); }
    .ul-ledger-all-grid .ul-ledger-report { width:100%; }
    .ul-ledger-report-compact { width:100%;box-sizing:border-box; }
    .ul-ledger-dashboard + .ul-ledger-report { padding:13px 10px;border:1px solid var(--border-color);border-top:0;border-radius:0 0 12px 12px;background:var(--bg-card); }
    @media(max-width:650px) {
      .ul-ledger-dashboard { gap:3px;padding:0 3px; }
      .ul-ledger-tab { height:51px;padding:5px 3px; }
      .ul-ledger-tab.active { height:57px; }
      .ul-ledger-tab-title { font-size:11px; font-weight:950; }
      .ul-ledger-tab-value { font-size:10px; }
      .ul-ledger-tab-state { font-size:9px; }
      .ul-ledger-tab-summary { gap:3px; }
      .ul-ledger-all-grid { padding:9px 6px; }
    }
    /* Three charge status colors are individual rounded blocks with a visible white gap. */
    .charge-donut-stats {
      display:grid!important;grid-template-rows:repeat(3,minmax(0,1fr));gap:5px!important;
      padding:6px!important;box-sizing:border-box;background:#fff!important;border:0!important;
      border-radius:0 10px 10px 0;overflow:visible;
    }
    .charge-stat {
      border:1px solid rgba(0,0,0,.13)!important;border-right:1px solid rgba(0,0,0,.13)!important;
      border-radius:9px!important;overflow:hidden;min-height:0;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1px 3px rgba(15,23,42,.08);
    }
    .charge-stat:last-child { border-bottom:1px solid rgba(0,0,0,.13)!important; }
    @media(max-width:650px) { .charge-donut-stats { gap:4px!important;padding:5px!important; } .charge-stat { border-radius:8px!important; } }
</style>
            <p style="font-size:12.5px;line-height:1.9;margin-bottom:12px;">ردیف‌ها را مستقیماً از Excel کپی و در کادر مربوط جای‌گذاری کنید. جداکننده ستون‌ها باید Tab باشد. اطلاعات ابتدا اعتبارسنجی می‌شود و در صورت وجود حتی یک خطا، هیچ ردیفی ذخیره نخواهد شد.</p>
            <div class="ec-bulk-grid">
              <section class="ec-bulk-panel"><h4>۱. ورود گروه‌های هزینه</h4>
                <div class="ec-bulk-help">ترتیب ستون‌ها: کد گروه، عنوان گروه، دسته‌بندی. دسته‌بندی جاری = ۱ و غیرجاری = ۲.</div>
                <textarea id="ecBulkGroups" class="form-control" spellcheck="false" oninput="Pages._previewExpenseCodingBulk('groups')" placeholder="کد گروه\tعنوان گروه\tدسته‌بندی\n100\tنیروی انسانی و خدمات\t1\n300\tتعمیرات اساسی و بازسازی\t2"></textarea>
                <div id="ecBulkGroupsPreview" class="ec-bulk-preview"></div><div class="ec-bulk-codes"><span>۱ = هزینه جاری</span><span>۲ = هزینه غیرجاری</span></div>
              </section>
              <section class="ec-bulk-panel"><h4>۲. ورود سرفصل‌های هزینه</h4>
                <div class="ec-bulk-help">ترتیب ستون‌ها: کد سرفصل، کد گروه، عنوان سرفصل، روش تسهیم، مسئول پرداخت.</div>
                <textarea id="ecBulkHeads" class="form-control" spellcheck="false" oninput="Pages._previewExpenseCodingBulk('heads')" placeholder="کد سرفصل\tکد گروه\tعنوان سرفصل\tروش تسهیم\tمسئول پرداخت\n100-001\t100\tحقوق و دستمزد\t1\t2"></textarea>
                <div id="ecBulkHeadsPreview" class="ec-bulk-preview"></div><div class="ec-bulk-codes"><span>۱ = مساوی</span><span>۲ = متراژ</span><span>۳ = تعداد ساکنان</span><span>۴ = تعداد پارکینگ</span><span>مسئول: ۱ = مالک</span><span>۲ = ساکن واحد</span></div>
              </section>
            </div>
            <div style="margin-top:12px;padding:10px 12px;border-radius:8px;background:var(--bg-subtle);font-size:11.5px;line-height:1.85;"><strong>نکته:</strong> ابتدا گروه‌ها و سپس سرفصل‌ها پردازش می‌شوند؛ بنابراین می‌توانید هر دو جدول را هم‌زمان وارد کنید. کدهای تکراری یا سرفصل‌هایی که گروه والد ندارند، پذیرفته نمی‌شوند. ردیف عنوان ستون‌ها اختیاری است.</div>
          `, `<button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button><button type="button" class="btn btn-teal" onclick="Actions.importExpenseCodingBulk()">اعتبارسنجی و ثبت گروهی اطلاعات</button>`, true);
        },

        expenseGroupForm(id = null) {
          const g = id ? DB.state.expenseGroups.find(x => x.id === id) : null;
          const categoryType = g?.categoryType === 'non_current' ? 'non_current' : 'current';
          UI.openModal(g ? 'ویرایش گروه هزینه' : 'افزودن گروه هزینه جدید', `
            <div class="form-grid">
              <div class="form-group">
                <label>کد سه‌رقمی گروه *</label>
                <input type="text" id="mEgCode" class="form-control" value="${Num.formatText(g?.code || '')}" placeholder="مثال: ۲۳۰ یا ۳۲۰" />
              </div>
              <div class="form-group">
                <label>عنوان گروه هزینه *</label>
                <input type="text" id="mEgTitle" class="form-control" value="${UI.esc(g?.title || '')}" />
              </div>
              <div class="form-group">
                <label>دسته‌بندی *</label>
                <select id="mEgCategory" class="form-control">
                  <option value="current" ${categoryType === 'current' ? 'selected' : ''}>هزینه جاری</option>
                  <option value="non_current" ${categoryType === 'non_current' ? 'selected' : ''}>هزینه غیرجاری</option>
                </select>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveExpenseGroup('${id || ''}')">ذخیره گروه</button>
          `);
        },

        _suggestNextHeadCode(groupId) {
          const grp = DB.state.expenseGroups.find(g => g.id === groupId);
          if (!grp) return '';
          const gCode = Num.toLatin(grp.code).trim();
          const usedCodes = new Set(DB.state.expenseHeads
            .filter(h => h.groupId === groupId)
            .map(h => Num.toLatin(h.code).trim()));
          let next = 1;
          while (next <= 999 && usedCodes.has(`${gCode}-${String(next).padStart(3, '0')}`)) next++;
          return next <= 999 ? `${gCode}-${String(next).padStart(3, '0')}` : '';
        },

        expenseHeadForm(id = null, explicitGroupId = null) {
          const h = id ? DB.state.expenseHeads.find(x => x.id === id) : null;
          const activeGroups = DB.state.expenseGroups.filter(g => g.active !== false);
          const selectedGroupId = explicitGroupId || this._expenseCodingSelectedGroupId;
          const defaultGrpId = h?.groupId || (activeGroups.some(g => g.id === selectedGroupId) ? selectedGroupId : activeGroups[0]?.id) || '';
          const suggestedCode = h ? h.code : this._suggestNextHeadCode(defaultGrpId);
          const parentGroup = DB.state.expenseGroups.find(g=>g.id===defaultGrpId);
          const defaultResponsible = h?.defaultResponsibleType || (parentGroup?.categoryType==='non_current' ? 'owner' : 'resident');
          const defaultAllocation = h?.defaultAllocationMethod || HEAD_ALLOCATION_DEFAULTS[suggestedCode] || 'equal';
          const lockNewHeadGroup = !h && !!explicitGroupId && defaultGrpId === explicitGroupId;

          UI.openModal(h ? 'ویرایش سرفصل هزینه' : 'افزودن سرفصل هزینه جدید', `
            <div class="form-grid">
              <div class="form-group">
                <label>گروه هزینه *</label>
                <select id="mEhGroup" class="form-control" ${lockNewHeadGroup ? 'disabled' : (!h ? 'onchange="Modals._onEhGroupChange()"' : '')}>
                  ${activeGroups.map(g => `<option value="${g.id}" ${defaultGrpId === g.id ? 'selected' : ''}>${Num.formatText(g.code)} - ${UI.esc(g.title)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>کد سرفصل هزینه *</label>
                <input type="text" id="mEhCode" class="form-control" value="${Num.formatText(suggestedCode)}" placeholder="مثال: 100-004" ${lockNewHeadGroup ? 'readonly' : ''} />
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>عنوان سرفصل هزینه *</label>
                <input type="text" id="mEhTitle" class="form-control" value="${UI.esc(h?.title || '')}" />
              </div>
              <div class="form-group">
                <label>روش تسهیم پیش‌فرض این سرفصل</label>
                <select id="mEhAllocationMethod" class="form-control">
                  <option value="equal" ${defaultAllocation === 'equal' ? 'selected' : ''}>مساوی بین واحدها</option>
                  <option value="area" ${defaultAllocation === 'area' ? 'selected' : ''}>بر اساس متراژ</option>
                  <option value="residents" ${defaultAllocation === 'residents' ? 'selected' : ''}>بر اساس تعداد ساکنان</option>
                  <option value="parking" ${defaultAllocation === 'parking' ? 'selected' : ''}>بر اساس تعداد پارکینگ</option>
                </select>
              </div>
              <div class="form-group">
                <label>مسئول پرداخت پیش‌فرض</label>
                <select id="mEhResponsible" class="form-control">
                  <option value="owner" ${defaultResponsible === 'owner' ? 'selected' : ''}>مالک</option>
                  <option value="resident" ${defaultResponsible === 'resident' ? 'selected' : ''}>ساکن واحد (مستأجر؛ در نبود مستأجر مالک)</option>
                </select>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveExpenseHead('${id || ''}')">ذخیره سرفصل</button>
          `);
        },

        _onEhGroupChange() {
          const grpId = document.getElementById('mEhGroup')?.value || '';
          const codeInp = document.getElementById('mEhCode');
          if (codeInp && grpId) {
            codeInp.value = Num.formatText(this._suggestNextHeadCode(grpId));
          }
        },

        autoChargeForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const pt = id ? DB.state.autoChargePatterns.find(x => x.id === id) : null;

          UI.openModal(pt ? 'ویرایش الگوی صدور خودکار شارژ' : 'تعریف الگوی صدور خودکار شارژ', `
            <div class="form-grid">
              <div class="form-group">
                <label>نوع شارژ *</label>
                <select id="mPatChargeType" class="form-control" onchange="Modals._syncAutoPatternTitle()">
                  <option value="current" ${(pt?.chargeNature || pt?.categoryType || 'current') !== 'non_current' ? 'selected' : ''}>شارژ جاری</option>
                  <option value="non_current" ${(pt?.chargeNature || pt?.categoryType) === 'non_current' ? 'selected' : ''}>شارژ غیرجاری/سرمایه‌ای</option>
                </select>
              </div>
              <div class="form-group">
                <label>عنوان الگوی شارژ *</label>
                <input type="text" id="mPatTitle" class="form-control" value="${UI.esc(pt?.title || ((pt?.chargeNature || pt?.categoryType)==='non_current' ? 'شارژ غیرجاری/سرمایه‌ای ساختمان' : 'شارژ جاری ساختمان'))}" />
              </div>
              <div class="form-group">
                <label>روش تقسیم شارژ</label>
                <select id="mPatMethod" class="form-control">
                  <option value="equal" ${pt?.method === 'equal' ? 'selected' : ''}>مساوی بین واحدها</option>
                  <option value="area" ${pt?.method === 'area' ? 'selected' : ''}>بر اساس متراژ واحد</option>
                  <option value="residents" ${pt?.method === 'residents' ? 'selected' : ''}>بر اساس تعداد ساکنان</option>
                  <option value="parking" ${pt?.method === 'parking' ? 'selected' : ''}>بر اساس تعداد پارکینگ</option>
                </select>
              </div>
              <div class="form-group">
                <label>مبلغ کل شارژ دوره *</label>
                ${Num.renderMoneyInput('mPatAmt', pt?.totalAmount || 0, true)}
              </div>
              <div class="auto-pattern-date-row">
                <div class="form-group">
                  <label>تاریخ شروع دوره *</label>
                  ${Jalali.renderField('mPatStart', pt?.startDate || Jalali.todayStr(), true)}
                </div>
                <div class="form-group">
                  <label>مهلت پرداخت پس از صدور (روز)</label>
                  <input type="text" id="mPatGrace" class="form-control" value="${Num.format(pt?.graceDays || 5)}" />
                </div>
                <div class="form-group">
                  <label>تناوب صدور</label>
                  <select id="mPatFreq" class="form-control">
                    <option value="ماهانه" ${pt?.frequency === 'ماهانه' ? 'selected' : ''}>ماهانه</option>
                    <option value="دوماهه" ${pt?.frequency === 'دوماهه' ? 'selected' : ''}>دوماهه</option>
                    <option value="فصلی" ${pt?.frequency === 'فصلی' ? 'selected' : ''}>فصلی (سه‌ماهه)</option>
                    <option value="سالانه" ${pt?.frequency === 'سالانه' ? 'selected' : ''}>سالانه</option>
                  </select>
                </div>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveAutoPattern('${id || ''}')">ذخیره الگو</button>
          `);
        },

        chargeEditForm(id) {
          const c = DB.state.charges.find(x => x.id === id);
          if (!c) return;
          const u = DB.state.units.find(x => x.id === c.unitId);

          UI.openModal(`ویرایش شارژ (${c.recordCode || ''}) — واحد ${Num.formatText(u?.unitNumber || '-')}`, `
            <div class="form-grid">
              <div class="form-group">
                <label>عنوان شارژ *</label>
                <input type="text" id="mChgTitle" class="form-control" value="${UI.esc(c.title)}" />
              </div>
              <div class="form-group">
                <label>مبلغ شارژ *</label>
                ${Num.renderMoneyInput('mChgAmt', c.amount, true)}
              </div>
              <div class="form-group">
                <label>تاریخ صدور *</label>
                ${Jalali.renderField('mChgIssue', c.issueDate, true)}
              </div>
              <div class="form-group">
                <label>تاریخ سررسید *</label>
                ${Jalali.renderField('mChgDue', c.dueDate || c.issueDate, true)}
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveChargeEdit('${id}')">ذخیره تغییرات</button>
          `);
        },

        discountForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const d = id ? DB.state.discounts.find(x => x.id === id) : null;
          const units = DB.forBuilding('units');
          const initialUnitId = d?.unitId || units[0]?.id || '';
          const unitCharges = DB.state.charges.filter(c => c.buildingId === b.id && c.unitId === initialUnitId);

          UI.openModal(d ? `ویرایش تخفیف (${d.recordCode || ''})` : 'ثبت تخفیف یا تعدیل جدید', `
            <div class="form-grid">
              <div class="form-group">
                <label>واحد مشمول تخفیف *</label>
                <select id="mDiscUnit" class="form-control" onchange="Modals._refreshDiscountChargeOptions()">
                  ${units.map(u => `<option value="${u.id}" ${initialUnitId === u.id ? 'selected' : ''}>واحد ${Num.formatText(u.unitNumber)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>شارژهای صادرشده این واحد *</label>
                <select id="mDiscCharge" class="form-control" onchange="Modals._selectDiscountCharge(true)">
                  <option value="">انتخاب شارژ صادرشده</option>
                  ${unitCharges.map(c => `<option value="${c.id}" ${d?.chargeId === c.id ? 'selected' : ''}>${UI.esc(c.title || 'شارژ')} — ${UI.esc(c.issueDate || '')} — ${Num.money(c.amount)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>تاریخ ثبت *</label>
                ${Jalali.renderField('mDiscDate', d?.date || Jalali.todayStr(), true)}
              </div>
              <div class="form-group">
                <label>مبلغ پایه مشمول تخفیف *</label>
                ${Num.renderMoneyInput('mDiscOrigAmt', d?.originalAmount || 0, true)}
              </div>
              <div class="form-group">
                <label>درصد تخفیف (٪)</label>
                <input type="text" id="mDiscPct" class="form-control" value="${d ? Num.format(d.percent) : ''}" placeholder="۰" oninput="Modals._syncDiscFromPercent()" />
              </div>
              <div class="form-group">
                <label>مبلغ تخفیف</label>
                ${Num.renderMoneyInput('mDiscAmt', d?.discountAmount || 0, true)}
              </div>
              <div class="form-group">
                <label>مبلغ نهایی پس از تخفیف</label>
                ${Num.renderMoneyInput('mDiscNetAmt', d?.netAmount || 0, false)}
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>علت تخفیف / توضیحات</label>
                <input type="text" id="mDiscReason" class="form-control" value="${UI.esc(d?.reason || '')}" placeholder="مثال: تخفیف خوش‌حسابی یا مصوبه هیئت مدیره" />
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveDiscount('${id || ''}')">ذخیره تخفیف</button>
          `);

          this._discLastEdited = d ? 'percent' : null;

          const origInp = document.getElementById('mDiscOrigAmt');
          const discInp = document.getElementById('mDiscAmt');
          const netInp = document.getElementById('mDiscNetAmt');

          if (origInp) {
            origInp.addEventListener('input', () => this._syncDiscFromBase());
          }
          if (discInp) {
            discInp.addEventListener('input', () => this._syncDiscFromAmount());
          }
          if (netInp) {
            netInp.addEventListener('input', () => this._syncDiscFromNet());
          }
          const chargeSelect = document.getElementById('mDiscCharge');
          if (d?.chargeId && chargeSelect?.value) {
            // هنگام ویرایش، توضیحات ثبت‌شده قبلی کاربر حفظ شود.
            this._selectDiscountCharge(false);
          } else if (!d && chargeSelect?.options.length === 2) {
            chargeSelect.selectedIndex = 1;
            this._selectDiscountCharge(true);
          }
        },

        _refreshDiscountChargeOptions() {
          const b = DB.activeBuilding();
          const unitId = document.getElementById('mDiscUnit')?.value || '';
          const chargeSelect = document.getElementById('mDiscCharge');
          if (!b || !chargeSelect) return;
          const charges = DB.state.charges.filter(c => c.buildingId === b.id && c.unitId === unitId);
          chargeSelect.innerHTML = `<option value="">انتخاب شارژ صادرشده</option>` + charges.map(c =>
            `<option value="${c.id}">${UI.esc(c.title || 'شارژ')} — ${UI.esc(c.issueDate || '')} — ${Num.money(c.amount)}</option>`
          ).join('');
          const origEl = document.getElementById('mDiscOrigAmt');
          if (origEl) {
            origEl.value = '';
            this._discLastEdited = null;
            this._syncDiscFromBase();
          }
        },

        _selectDiscountCharge(updateReason = true) {
          const chargeId = document.getElementById('mDiscCharge')?.value || '';
          const charge = DB.state.charges.find(c => c.id === chargeId);
          const origEl = document.getElementById('mDiscOrigAmt');
          if (!origEl) return;
          if (!charge) {
            origEl.value = '';
          } else {
            origEl.value = Num.format(charge.amount || 0);
          }

          // شرح خودکار برای کارتکس مالی: عنوان دقیق شارژ انتخاب‌شده در شرح تخفیف درج شود.
          // در زمان ویرایش سند، متن قبلی کاربر بازنویسی نمی‌شود.
          const reasonEl = document.getElementById('mDiscReason');
          if (updateReason && reasonEl && charge) {
            const chargeTitle = String(charge.title || 'شارژ صادرشده').trim();
            const autoReason = `تخفیف ${chargeTitle} این واحد`;
            reasonEl.value = autoReason;
          }

          this._discLastEdited = null;
          this._syncDiscFromBase();
        },

        _syncDiscFromBase() {
          const origEl = document.getElementById('mDiscOrigAmt');
          const pctEl = document.getElementById('mDiscPct');
          const discEl = document.getElementById('mDiscAmt');
          const netEl = document.getElementById('mDiscNetAmt');
          if (!origEl || !pctEl || !discEl || !netEl) return;

          const rawOrig = Num.toLatin(origEl.value).trim();
          const orig = Num.parseAmount(rawOrig);

          if (!rawOrig || orig <= 0) {
            pctEl.value = '';
            discEl.value = '';
            netEl.value = '';
            return;
          }

          if (this._discLastEdited === 'amount') {
            this._syncDiscFromAmount();
          } else if (this._discLastEdited === 'net') {
            this._syncDiscFromNet();
          } else {
            this._syncDiscFromPercent();
          }
        },

        _syncDiscFromPercent() {
          this._discLastEdited = 'percent';
          const origEl = document.getElementById('mDiscOrigAmt');
          const pctEl = document.getElementById('mDiscPct');
          const discEl = document.getElementById('mDiscAmt');
          const netEl = document.getElementById('mDiscNetAmt');
          if (!origEl || !pctEl || !discEl || !netEl) return;

          const rawPct = Num.toLatin(pctEl.value).trim();
          const orig = Num.parseAmount(origEl.value);

          if (rawPct === '') {
            discEl.value = '';
            netEl.value = orig > 0 ? Num.format(orig) : '';
            return;
          }

          if (orig <= 0) {
            discEl.value = Num.format(0);
            netEl.value = Num.format(0);
            return;
          }

          let pct = Num.parseAmount(rawPct);
          if (pct < 0) pct = 0;
          if (pct > 100) pct = 100;
          if (Num.parseAmount(pctEl.value) !== pct) pctEl.value = Num.format(pct);

          const disc = Math.round(((orig * pct) / 100) * 100) / 100;
          const net = Math.max(0, Math.round((orig - disc) * 100) / 100);

          discEl.value = Num.format(disc);
          netEl.value = Num.format(net);
        },

        _syncDiscFromAmount() {
          this._discLastEdited = 'amount';
          const origEl = document.getElementById('mDiscOrigAmt');
          const pctEl = document.getElementById('mDiscPct');
          const discEl = document.getElementById('mDiscAmt');
          const netEl = document.getElementById('mDiscNetAmt');
          if (!origEl || !pctEl || !discEl || !netEl) return;

          const rawDisc = Num.toLatin(discEl.value).trim();
          const orig = Num.parseAmount(origEl.value);

          if (rawDisc === '') {
            pctEl.value = '';
            netEl.value = orig > 0 ? Num.format(orig) : '';
            return;
          }

          if (orig <= 0) {
            pctEl.value = Num.format(0);
            netEl.value = Num.format(0);
            return;
          }

          let disc = Num.parseAmount(rawDisc);
          if (disc < 0) disc = 0;
          if (disc > orig) {
            disc = orig;
            discEl.value = Num.format(disc);
          }

          const pct = Math.round(((disc / orig) * 100) * 100) / 100;
          const net = Math.max(0, Math.round((orig - disc) * 100) / 100);

          pctEl.value = Num.format(pct);
          netEl.value = Num.format(net);
        },

        _syncDiscFromNet() {
          this._discLastEdited = 'net';
          const origEl = document.getElementById('mDiscOrigAmt');
          const pctEl = document.getElementById('mDiscPct');
          const discEl = document.getElementById('mDiscAmt');
          const netEl = document.getElementById('mDiscNetAmt');
          if (!origEl || !pctEl || !discEl || !netEl) return;

          const rawNet = Num.toLatin(netEl.value).trim();
          const orig = Num.parseAmount(origEl.value);

          if (rawNet === '') {
            discEl.value = '';
            pctEl.value = '';
            return;
          }

          if (orig <= 0) {
            discEl.value = Num.format(0);
            pctEl.value = Num.format(0);
            return;
          }

          let net = Num.parseAmount(rawNet);
          if (net < 0) {
            net = 0;
            netEl.value = Num.format(0);
          }
          if (net > orig) {
            net = orig;
            netEl.value = Num.format(net);
          }

          const disc = Math.max(0, Math.round((orig - net) * 100) / 100);
          const pct = Math.round(((disc / orig) * 100) * 100) / 100;

          discEl.value = Num.format(disc);
          pctEl.value = Num.format(pct);
        },

        _toggleReceiptGroupMode(nextMode) {
          if ((document.getElementById('mRecPayerType')?.value || 'unit') !== 'unit') {
            return UI.toast('تسویه گروهی فقط برای پرداخت‌کننده از نوع «واحد ساختمان» قابل استفاده است.','warning');
          }
          this._receiptFormDraft = {
            payerType: document.getElementById('mRecPayerType')?.value || 'unit',
            unitId: document.getElementById('mRecUnit')?.value || '',
            partyType: document.getElementById('mRecParty')?.value || 'owner',
            date: document.getElementById('mRecDate')?.value || Jalali.todayStr(),
            amount: Num.toBaseRial(document.getElementById('mRecAmt')?.value || 0),
            accountId: document.getElementById('mRecAcc')?.value || '',
            method: document.getElementById('mRecMethod')?.value || '',
            refNo: document.getElementById('mRecRefNo')?.value || '',
            desc: document.getElementById('mRecDesc')?.value || '',
            contractorId: document.getElementById('mRecContractor')?.value || '',
            incomeTitle: document.getElementById('mRecMiscTitle')?.value || '',
            shortDesc: document.getElementById('mRecShortDesc')?.value || ''
          };
          const next = Boolean(nextMode);
          UI.closeModal();
          this.receiptForm(null, next);
        },

        receiptForm(id = null, groupMode = false) {
          const b = DB.activeBuilding();
          if (!b) return;
          const draft = this._receiptFormDraft || {}; this._receiptFormDraft = null;
          const r = id ? DB.state.receipts.find(x => x.id === id) : null;
          const units = DB.forBuilding('units');
          const contractors = DB.state.contractors.filter(c => c.active !== false || c.id === r?.contractorId);
          const accounts = DB.forBuilding('accounts').filter(a => a.active !== false || a.id === r?.accountId);
          const payerType = r?.payerType || draft.payerType || 'unit';
          const initialUnit = units.find(u=>u.id===(r?.unitId || draft.unitId || units[0]?.id));
          const initialPartyType = r ? (r.payerPartyType || 'owner') : (draft.partyType || (initialUnit?.tenantId ? 'tenant' : 'owner'));
          const miscTitles = ['اجاره مشاعات','اجاره سالن اجتماعات','اجاره تابلو و تبلیغات محیطی','اجاره فضاهای تفریحی و ورزشی','درآمد استخر','اجاره پارکینگ','اجاره انباری و فضاهای اختصاصی مشترک','اجاره محل نصب دستگاه خودپرداز و تجهیزات مخابراتی','درآمد فروش ضایعات و اقلام اسقاطی','دریافت خسارت و جرایم قراردادی','درآمد خدمات و امکانات مشترک','سایر درآمدهای متفرقه'];
          this._receiptGroupMode = Boolean(groupMode || r?.groupSettlement);
          const selectedIds = r?.groupSelectedChargeIds || (r?.chargeAllocations || []).map(a=>a.chargeId);
          UI.openModal(r ? `ویرایش سند دریافت (${r.recordCode || r.voucherNo})` : (this._receiptGroupMode ? 'تسویه گروهی شارژ واحد' : 'ثبت دریافت وجه جدید'), `
            <div class="receipt-form-topbar">
              <div class="receipt-form-caption">${r ? 'ویرایش سند دریافت وجه' : 'ثبت دریافت وجه جدید'}</div>
              <div class="receipt-top-actions">
                <button type="button" class="receipt-nav-btn" aria-label="بستن" title="بستن" onclick="UI.closeModal()">×</button>
                <button type="button" class="receipt-nav-btn" aria-label="بازگشت" title="بازگشت" onclick="UI.closeModal()">←</button>
                ${!r ? `<button type="button" class="btn btn-dark receipt-group-toggle" onclick="Modals._toggleReceiptGroupMode(${!this._receiptGroupMode})">${this._receiptGroupMode?'بازگشت به ثبت دریافت عادی':'تسویه گروهی شارژ واحد'}</button>` : ''}
              </div>
            </div>
            <div class="form-grid receipt-form-grid">
              <div class="form-group receipt-type">
                <label>نوع پرداخت‌کننده *</label>
                <select id="mRecPayerType" class="form-control" onchange="Modals._toggleRecPayerTarget()">
                  <option value="unit" ${payerType === 'unit' ? 'selected' : ''}>واحد ساختمان</option>
                  <option value="contractor" ${payerType === 'contractor' ? 'selected' : ''}>پیمانکار / فروشنده</option>
                  <option value="misc" ${payerType === 'misc' ? 'selected' : ''}>سایر درآمدهای ساختمان</option>
                </select>
              </div>
              <div class="form-group receipt-unit" id="mRecUnitGroup" style="display:${payerType === 'unit' ? 'flex' : 'none'};">
                <label>واحد پرداخت‌کننده *</label>
                <select id="mRecUnit" class="form-control" onchange="Modals._refreshReceiptCharges();Modals._applyReceiptChargeAmount();Modals._syncReceiptDescription()">
                  ${units.map(u => `<option value="${u.id}" ${(r?.unitId || initialUnit?.id) === u.id ? 'selected' : ''}>واحد ${Num.formatText(u.unitNumber)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group receipt-party" id="mRecPartyGroup" style="display:${payerType === 'unit' ? 'flex' : 'none'};">
                <label>پرداخت‌کننده واقعی *</label>
                <select id="mRecParty" class="form-control" onchange="Modals._refreshReceiptCharges();Modals._applyReceiptChargeAmount();Modals._syncReceiptDescription()">
                  <option value="owner" ${initialPartyType==='owner'?'selected':''}>مالک</option>
                  <option value="tenant" ${initialPartyType==='tenant'?'selected':''}>مستأجر</option>
                </select>
              </div>
              <div class="form-group receipt-contractor" id="mRecContractorGroup" style="display:${payerType === 'contractor' ? 'flex' : 'none'};">
                <label>پیمانکار / فروشنده پرداخت‌کننده *</label>
                <select id="mRecContractor" class="form-control" onchange="Modals._clearReceiptDescription();Modals._syncReceiptDescription()">
                  ${contractors.map(c => `<option value="${c.id}" ${(r?.contractorId || draft.contractorId) === c.id ? 'selected' : ''}>${UI.esc(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group receipt-misc" id="mRecMiscTitleGroup" style="display:${payerType === 'misc' ? 'flex' : 'none'};">
                <label>عنوان درآمدهای ساختمان *</label>
                <select id="mRecMiscTitle" class="form-control" onchange="Modals._syncReceiptDescription()">
                  ${miscTitles.map(t=>`<option value="${UI.esc(t)}" ${(r?.incomeTitle || draft.incomeTitle)===t?'selected':''}>${UI.esc(t)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group receipt-short-desc" id="mRecShortDescGroup" style="display:${payerType !== 'unit' ? 'flex' : 'none'};">
                <label>شرح کوتاه (اختیاری)</label>
                <input type="text" id="mRecShortDesc" class="form-control" value="${UI.esc(r?.shortDesc || draft.shortDesc || '')}" placeholder="شرح تکمیلی را وارد کنید" oninput="Modals._syncReceiptDescription()" />
              </div>

              <div class="form-group receipt-charge" id="mRecChargeGroup" style="display:${payerType === 'unit' && !this._receiptGroupMode ? 'flex' : 'none'};">
                <label>شارژهای جاری/غیرجاری تسویه‌نشده واحد</label>
                <select id="mRecCharge" class="form-control" onchange="Modals._applyReceiptChargeAmount();Modals._syncReceiptDescription()"><option value="all">همه شارژهای قابل دریافت</option></select>
              </div>
              <div class="form-group receipt-group-charges" id="mRecGroupChargesWrap" style="display:${payerType === 'unit' && this._receiptGroupMode ? 'flex' : 'none'};">
                <div class="receipt-charge-heading">
                  <label>شارژهای جاری/غیرجاری تسویه‌نشده واحد</label>
                  <button type="button" class="btn btn-outline btn-sm" onclick="Modals._setAllReceiptGroupCharges(true)">انتخاب همه شارژها</button>
                </div>
                <div id="mRecGroupCharges" class="receipt-group-charge-list"></div>
                <small class="receipt-help">در شروع، هیچ شارژی انتخاب نشده است. مبلغ بر اساس موارد انتخاب‌شده محاسبه می‌شود؛ در پرداخت ناقص، مانده شارژها حفظ خواهد شد.</small>
              </div>

              <div class="form-group receipt-date">
                <label>تاریخ دریافت *</label>
                ${Jalali.renderField('mRecDate', r?.date || draft.date || Jalali.todayStr(), true)}
              </div>
              <div class="form-group receipt-amount">
                <label>مبلغ دریافتی *</label>
                ${Num.renderMoneyInput('mRecAmt', r?.amount || draft.amount || 0, true)}
              </div>
              <div class="form-group receipt-account">
                <label>حساب بانکی / صندوق مقصد *</label>
                <select id="mRecAcc" class="form-control">
                  ${accounts.map(a => `<option value="${a.id}" ${(r?.accountId || draft.accountId) === a.id ? 'selected' : ''}>${UI.esc(a.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group receipt-method">
                <label>روش دریافت</label>
                <select id="mRecMethod" class="form-control">
                  <option value="کارت به کارت / انتقال بانکی" ${(r?.method || draft.method) === 'کارت به کارت / انتقال بانکی' ? 'selected' : ''}>کارت به کارت / انتقال بانکی</option>
                  <option value="دستگاه کارتخوان (POS)" ${(r?.method || draft.method) === 'دستگاه کارتخوان (POS)' ? 'selected' : ''}>دستگاه کارتخوان (POS)</option>
                  <option value="نقدی (صندوق)" ${(r?.method || draft.method) === 'نقدی (صندوق)' ? 'selected' : ''}>نقدی (صندوق)</option>
                  <option value="چک بانکی" ${(r?.method || draft.method) === 'چک بانکی' ? 'selected' : ''}>چک بانکی</option>
                </select>
              </div>
              <div class="form-group receipt-ref">
                <label>شماره پیگیری / ارجاع</label>
                <input type="text" id="mRecRefNo" class="form-control" value="${Num.formatText(r?.refNo || draft.refNo || '')}" />
              </div>
              <div class="form-group receipt-desc">
                <label>توضیحات / بابت *</label>
                <input type="text" id="mRecDesc" class="form-control" value="${UI.esc(r?.desc || draft.desc || '')}" />
              </div>
              <div class="form-group receipt-files">
                <label>پیوست فیش / تصویر رسید (اختیاری)</label>
                <input type="file" id="mRecFiles" class="form-control" multiple />
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveReceipt('${id || ''}')">ثبت دریافت و صدور رسید</button>
          `, true);
          document.getElementById('modalBox')?.classList.add('receipt-layout');
          this._editingReceiptId = r?.id || null;
          this._receiptFormEditing = Boolean(r);
          this._receiptLastUnitId = null;
          this._toggleRecPayerTarget();
          this._refreshReceiptCharges();
          if (r?.chargeAllocations?.length === 1 && !this._receiptGroupMode) {
            const chargeSelect=document.getElementById('mRecCharge');
            if(chargeSelect)chargeSelect.value=r.chargeAllocations[0].chargeId;
          }
          if (this._receiptGroupMode) this._renderReceiptGroupCharges(selectedIds);
          if (!r) this._applyReceiptChargeAmount();
          if (r && payerType !== 'unit') { const descEl=document.getElementById('mRecDesc'); if(descEl)descEl.value=r.desc||''; }
          else if (!r) this._syncReceiptDescription();
          const amtEl=document.getElementById('mRecAmt');
          if(amtEl && payerType==='unit')amtEl.addEventListener('input',()=>this._syncReceiptDescription());
        },

        _isReceiptNonCurrentCharge(c) {
          const raw = `${c?.chargeType || ''} ${c?.title || ''}`.toLowerCase();
          return FinanceEngine.isNonCurrentCharge(c);
        },

        _getReceiptEligibleCharges(unitId, partyType, excludeReceiptId = null) {
          const unit = DB.state.units.find(u=>u.id===unitId);
          if (!unit) return [];
          return DB.state.charges.filter(c=>c.unitId===unitId).map(c=>({c,balance:FinanceEngine.getChargeOutstanding(c.id, excludeReceiptId)}))
            .filter(x=>x.balance>0)
            .filter(x=>{
              const nonCurrent=this._isReceiptNonCurrentCharge(x.c);
              if (unit.tenantId) return partyType==='tenant' ? !nonCurrent : nonCurrent;
              return partyType==='owner';
            })
            .sort((a,z)=>Jalali.compare(a.c.issueDate,z.c.issueDate));
        },

        _toggleRecPayerTarget() {
          const val = document.getElementById('mRecPayerType')?.value || 'unit';
          const ids = ['mRecUnitGroup','mRecPartyGroup','mRecChargeGroup','mRecGroupChargesWrap','mRecContractorGroup','mRecMiscTitleGroup','mRecShortDescGroup'];
          const show = (id, yes) => { const el=document.getElementById(id); if(el)el.style.display=yes?'flex':'none'; };
          show('mRecUnitGroup',val==='unit'); show('mRecPartyGroup',val==='unit');
          show('mRecChargeGroup',val==='unit'&&!this._receiptGroupMode); show('mRecGroupChargesWrap',val==='unit'&&this._receiptGroupMode);
          show('mRecContractorGroup',val==='contractor'); show('mRecMiscTitleGroup',val==='misc'); show('mRecShortDescGroup',val!=='unit');
          if(val==='contractor'){this._clearReceiptDescription();this._syncReceiptDescription();}
          if(val==='unit'){this._refreshReceiptCharges();this._applyReceiptChargeAmount();}
          else this._syncReceiptDescription();
        },

        _refreshReceiptCharges() {
          const unitId=document.getElementById('mRecUnit')?.value||'';
          const unit=DB.state.units.find(u=>u.id===unitId);
          const party=document.getElementById('mRecParty');
          if(party){
            const hasTenant=!!unit?.tenantId;
            const unitChanged=!!this._receiptLastUnitId && this._receiptLastUnitId!==unitId;
            party.disabled=!hasTenant;
            if(!hasTenant) party.value='owner';
            else if(unitChanged || (!this._receiptFormEditing && !this._receiptLastUnitId)) party.value='tenant';
          }
          this._receiptLastUnitId=unitId;
          const sel=document.getElementById('mRecCharge');
          const partyType=party?.value||'owner';
          const charges=this._getReceiptEligibleCharges(unitId,partyType,this._editingReceiptId);
          if(sel){
            const old=sel.value;
            sel.innerHTML=`<option value="">انتخاب یک شارژ تسویه‌نشده</option>`+charges.map(x=>`<option value="${x.c.id}">${UI.esc(x.c.title||'شارژ')} | ${Num.formatText(x.c.issueDate)} | ${this._isReceiptNonCurrentCharge(x.c)?'غیرجاری':'جاری'} | مانده ${Num.money(x.balance)}</option>`).join('');
            if(old&&charges.some(x=>x.c.id===old))sel.value=old;else sel.value='';
          }
          if(this._receiptGroupMode)this._renderReceiptGroupCharges();
        },

        _renderReceiptGroupCharges(keepIds = null) {
          const wrap=document.getElementById('mRecGroupCharges'); if(!wrap)return;
          const unitId=document.getElementById('mRecUnit')?.value||'';
          const partyType=document.getElementById('mRecParty')?.value||'owner';
          const charges=this._getReceiptEligibleCharges(unitId,partyType,this._editingReceiptId);
          const selected=keepIds || Array.from(document.querySelectorAll('.m-rec-group-charge:checked')).map(x=>x.value);
          if(!charges.length){wrap.innerHTML='<div style="color:var(--text-muted);padding:10px;">شارژ تسویه‌نشده قابل دریافت برای این پرداخت‌کننده وجود ندارد.</div>';return;}
          wrap.innerHTML=charges.map(x=>`<label style="display:flex;align-items:center;gap:9px;padding:8px;border-bottom:1px solid var(--border);cursor:pointer;"><input class="m-rec-group-charge" type="checkbox" value="${x.c.id}" ${selected.includes(x.c.id)?'checked':''} onchange="Modals._applyReceiptChargeAmount();Modals._syncReceiptDescription()"><span style="flex:1;">${UI.esc(x.c.title||'شارژ')} — سند ${UI.esc(x.c.recordCode||'-')} — ${this._isReceiptNonCurrentCharge(x.c)?'غیرجاری':'جاری'}</span><strong>${Num.money(x.balance)}</strong></label>`).join('');
        },

        _setAllReceiptGroupCharges(checked) {
          document.querySelectorAll('.m-rec-group-charge').forEach(x=>x.checked=checked);
          this._applyReceiptChargeAmount(); this._syncReceiptDescription();
        },

        _applyReceiptChargeAmount() {
          const unitId=document.getElementById('mRecUnit')?.value;
          const amountEl=document.getElementById('mRecAmt');
          if(!amountEl||!unitId)return;
          const partyType=document.getElementById('mRecParty')?.value||'owner';
          const charges=this._getReceiptEligibleCharges(unitId,partyType,this._editingReceiptId);
          let chosen=[];
          if(this._receiptGroupMode){const ids=Array.from(document.querySelectorAll('.m-rec-group-charge:checked')).map(x=>x.value);chosen=charges.filter(x=>ids.includes(x.c.id));}
          else {const val=document.getElementById('mRecCharge')?.value||'';chosen=val?charges.filter(x=>x.c.id===val):[];}
          const total=chosen.reduce((sum,x)=>sum+x.balance,0);
          amountEl.value=Num.format(Num.fromBaseRial(total));
          amountEl.dispatchEvent(new Event('input',{bubbles:true}));
          this._syncReceiptDescription();
        },

        _clearReceiptDescription() { const el=document.getElementById('mRecDesc'); if(el)el.value=''; },

        _syncReceiptDescription() {
          const descEl=document.getElementById('mRecDesc'); if(!descEl)return;
          const type=document.getElementById('mRecPayerType')?.value||'unit';
          const short=document.getElementById('mRecShortDesc')?.value.trim()||'';
          if(type==='contractor'){
            const c=DB.state.contractors.find(x=>x.id===document.getElementById('mRecContractor')?.value);
            descEl.value=[`استرداد وجه یا واریز از طرف ${c?.name||'پیمانکار'}`,short].filter(Boolean).join(' — ');return;
          }
          if(type==='misc'){
            const title=document.getElementById('mRecMiscTitle')?.value||'سایر درآمدهای متفرقه';
            descEl.value=[`بابت ${title}`,short].filter(Boolean).join(' — ');return;
          }
          const unit=DB.state.units.find(x=>x.id===document.getElementById('mRecUnit')?.value);
          if(!unit)return;
          const party=document.getElementById('mRecParty')?.value||'owner';
          const amount=Num.toBaseRial(document.getElementById('mRecAmt')?.value||0);
          const charges=this._getReceiptEligibleCharges(unit.id,party,this._editingReceiptId);
          let chosen=[];
          if(this._receiptGroupMode){const ids=Array.from(document.querySelectorAll('.m-rec-group-charge:checked')).map(x=>x.value);chosen=charges.filter(x=>ids.includes(x.c.id));}
          else {const val=document.getElementById('mRecCharge')?.value||'';chosen=val?charges.filter(x=>x.c.id===val):[];}
          const total=chosen.reduce((sum,x)=>sum+x.balance,0);
          let base='پرداخت شارژ ساختمان';
          if(this._receiptGroupMode){const codes=chosen.map(x=>x.c.recordCode||x.c.id).join('، ');base=`${amount>0&&amount<total?'پرداخت قسمتی از ':''}بابت تسویه گروهی شارژ${codes?` — اسناد ${codes}`:''}`;}
          else if(chosen.length===1){const x=chosen[0];const title=`${x.c.title||'شارژ ساختمان'} واحد ${Num.formatText(unit.unitNumber)}`;base=`${amount>0&&amount<x.balance?'پرداخت قسمتی از ':'تسویه '}${title}`;}
          else if(chosen.length>1){base=`${amount>0&&amount<total?'پرداخت قسمتی از ':''}تسویه شارژهای واحد ${Num.formatText(unit.unitNumber)}`;}
          descEl.value=base;
        },

        receiptDetail(id) {
          const r = DB.state.receipts.find(x => x.id === id);
          if (!r) return;
          const b = DB.state.buildings.find(x => x.id === r.buildingId);
          const u = DB.state.units.find(x => x.id === r.unitId);
          const c = DB.state.contractors.find(x => x.id === r.contractorId);
          const owner = u ? DB.state.persons.find(p => p.id === u.ownerId) : null;
          const a = DB.state.accounts.find(x => x.id === r.accountId);

          const payerPerson = r.payerPersonId ? DB.state.persons.find(p=>p.id===r.payerPersonId) : null;
          const payerText = r.payerType === 'contractor' && c
            ? `پیمانکار: ${c.name}`
            : (u ? `واحد ${Num.formatText(u.unitNumber)} — ${r.payerPartyType==='tenant'?'مستأجر':'مالک'}: ${payerPerson?.fullName || owner?.fullName || ''}` : `درآمد متفرقه${r.incomeTitle ? ': '+r.incomeTitle : ''}`);

          UI.openModal('رسید رسمی دریافت وجه', `
            <div class="official-voucher-sheet">
              ${UI.renderOfficialHeader(b, 'شماره رسید دریافت', r.recordCode || r.voucherNo, r.date)}
              <div style="text-align:center;font-weight:800;font-size:15px;margin-bottom:14px;color:#142B4A;">رسید رسمی دریافت وجه</div>
              <div class="voucher-grid">
                <div><strong>پرداخت‌کننده:</strong> ${UI.esc(payerText)}</div>
                <div><strong>حساب / صندوق مقصد:</strong> ${UI.esc(a?.name || '-')}</div>
                <div><strong>روش دریافت:</strong> ${UI.esc(r.method || '-')}</div>
                <div><strong>شماره پیگیری:</strong> ${Num.formatText(r.refNo || '-')}</div>
                <div style="grid-column:1 / -1;"><strong>بابت / شرح:</strong> ${UI.esc(r.desc || '-')}</div>
              </div>
              <div class="voucher-amount-box">
                <span>مبلغ دریافت‌شده:</span>
                <span style="font-size:16px;color:#189588;">${Num.money(r.amount)}</span>
              </div>
              <div class="no-print" style="margin-bottom:10px;">
                <strong>ضمائم سند:</strong> ${Attachments.renderList(r.attachments)}
              </div>
              <div class="voucher-signatures">
                <div class="signature-box"><span>امضای پرداخت‌کننده:</span><span></span></div>
                <div class="signature-box" style="text-align:left;"><span>امضاء و مهر مدیریت ساختمان:</span><span></span></div>
              </div>
            </div>
          `, `
            ${r.groupSettlement ? `<button type="button" class="btn btn-yellow" onclick="UI.closeModal(); Modals.receiptForm('${r.id}',true)">ویرایش تسویه گروهی</button><button type="button" class="btn btn-danger" onclick="UI.closeModal(); Actions.confirmDeleteRecord('receipts','${r.id}')">حذف تسویه گروهی</button>` : `<button type="button" class="btn btn-yellow" onclick="UI.closeModal(); Modals.receiptForm('${r.id}')">ویرایش سند</button><button type="button" class="btn btn-danger" onclick="UI.closeModal(); Actions.confirmDeleteRecord('receipts','${r.id}')">حذف سند</button>`}
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ رسید رسمی</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `);
        },

        paymentForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const p = id ? DB.state.payments.find(x => x.id === id) : null;
          if (p && (p.expenseId || p.expensePaymentType)) {
            UI.toast('این پرداخت به فاکتور پیمانکار متصل است؛ اصلاح آن باید از صفحه همان فاکتور انجام شود.', 'warning');
            return;
          }
          const contractors = DB.state.contractors.filter(c => c.active !== false || c.id === p?.contractorId);
          const units = DB.forBuilding('units');
          const accounts = DB.forBuilding('accounts').filter(a => a.active !== false || a.id === p?.accountId);
          const payeeType = p?.payeeType || 'contractor';
          this._legacyIndependentPaymentEdit = Boolean(p && p.payeeType === 'contractor' && !p.expenseId && !p.expensePaymentType);
          this._editingPayeePartyType = p?.payeePartyType || '';

          UI.openModal(p ? `ویرایش سند پرداخت (${p.recordCode || p.voucherNo})` : 'ثبت پرداخت وجه جدید', `
            <div class="payment-layout">
              <div class="payment-form-topbar">
                <div class="payment-top-actions">
                  <button type="button" class="payment-nav-btn" onclick="UI.closeModal()" aria-label="بستن">×</button>
                  <button type="button" class="payment-nav-btn" onclick="UI.handleModalBack()" aria-label="بازگشت">←</button>
                  ${!p ? `<button type="button" class="btn btn-dark" onclick="Modals.bulkExpenseSettlementForm()">تسویه گروهی فاکتورهای پیمانکار</button>` : ''}
                </div>
                <div class="payment-form-caption">ثبت پرداخت وجه جدید</div>
              </div>
              <div class="form-grid">
                <div class="form-group payment-type">
                  <label>نوع دریافت‌کننده وجه *</label>
                  <select id="mPayType" class="form-control" onchange="Modals._togglePayeeTarget()">
                    <option value="contractor" ${payeeType === 'contractor' ? 'selected' : ''}>پیمانکار / فروشنده</option>
                    <option value="unit" ${payeeType === 'unit' ? 'selected' : ''}>واحد ساختمان (استرداد بستانکاری)</option>
                  </select>
                </div>
                <div class="form-group payment-con" id="mPayConGroup" style="display:${payeeType === 'contractor' ? 'flex' : 'none'};">
                  <label>پیمانکار / فروشنده *</label>
                  <select id="mPayCon" class="form-control" onchange="Modals._refreshPayInvoices()"><option value="">-- انتخاب پیمانکار --</option>
                    ${contractors.map(c => `<option value="${c.id}" ${p?.contractorId === c.id ? 'selected' : ''}>${UI.esc(c.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group payment-con" id="mPayUnitGroup" style="display:${payeeType === 'unit' ? 'flex' : 'none'};">
                  <label>واحد دریافت‌کننده *</label>
                  <select id="mPayUnit" class="form-control" onchange="Modals._refreshPayeeParty()">${units.map(u => `<option value="${u.id}" ${p?.unitId === u.id ? 'selected' : ''}>واحد ${Num.formatText(u.unitNumber)}</option>`).join('')}</select>
                </div>
                <div class="form-group payment-invoices" id="mPayInvoiceGroup" style="display:${payeeType === 'contractor' ? 'flex' : 'none'};">
                  <label>فاکتورهای تسویه‌نشده *</label>
                  <select id="mPayInvoice" class="form-control" onchange="Modals._applyPayInvoiceAmount()"><option value="">ابتدا پیمانکار را انتخاب کنید</option></select>
                </div>
                <div class="form-group payment-invoices" id="mPayPartyGroup" style="display:${payeeType === 'unit' ? 'flex' : 'none'};">
                  <label>دریافت‌کننده واقعی *</label><select id="mPayParty" class="form-control" onchange="Modals._syncPayeeDescription()"></select>
                </div>
                <div class="form-group payment-date"><label>تاریخ پرداخت *</label>${Jalali.renderField('mPayDate', p?.date || Jalali.todayStr(), true)}</div>
                <div class="form-group payment-amount"><label>مبلغ پرداختی *</label>${Num.renderMoneyInput('mPayAmt', p?.amount || 0, true)}</div>
                <div class="form-group payment-account"><label>حساب بانکی / صندوق مبدأ *</label><select id="mPayAcc" class="form-control">${accounts.map(a => `<option value="${a.id}" ${p?.accountId === a.id ? 'selected' : ''}>${UI.esc(a.name)}</option>`).join('')}</select></div>
                <div class="form-group payment-method"><label>روش پرداخت</label><select id="mPayMethod" class="form-control"><option value="نقدی" ${p?.method==='نقدی'?'selected':''}>نقدی</option><option value="کارت به کارت / انتقال بانکی" ${p?.method==='کارت به کارت / انتقال بانکی'?'selected':''}>کارت به کارت / انتقال بانکی</option><option value="چک" ${p?.method==='چک'?'selected':''}>چک</option><option value="دستگاه کارتخوان (POS)" ${p?.method==='دستگاه کارتخوان (POS)'?'selected':''}>دستگاه کارتخوان (POS)</option></select></div>
                <div class="form-group payment-ref"><label>شماره پیگیری / ارجاع</label><input type="text" id="mPayRefNo" class="form-control" value="${Num.formatText(p?.refNo || '')}" /></div>
                <div class="form-group payment-desc"><label>توضیحات / بابت *</label><input type="text" id="mPayDesc" class="form-control" value="${UI.esc(p?.desc || '')}" placeholder="شرح پرداخت به‌صورت خودکار تکمیل می‌شود" /></div>
                <div class="form-group payment-files"><label>پیوست فیش / تصویر رسید (اختیاری)</label><input type="file" id="mPayFiles" class="form-control" multiple /></div>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.savePayment('${id || ''}')">ثبت پرداخت و صدور رسید</button>
          `, true);
          this._togglePayeeTarget();
          document.getElementById('mPayAmt')?.addEventListener('input',()=>this._syncPayInvoiceDescription());
        },

        _togglePayeeTarget() {
          const val = document.getElementById('mPayType')?.value || 'contractor';
          const cGrp = document.getElementById('mPayConGroup'), uGrp = document.getElementById('mPayUnitGroup');
          const iGrp = document.getElementById('mPayInvoiceGroup'), pGrp = document.getElementById('mPayPartyGroup');
          if (cGrp) cGrp.style.display = val === 'contractor' ? 'flex' : 'none';
          if (uGrp) uGrp.style.display = val === 'unit' ? 'flex' : 'none';
          if (iGrp) iGrp.style.display = val === 'contractor' ? 'flex' : 'none';
          if (pGrp) pGrp.style.display = val === 'unit' ? 'flex' : 'none';
          if (val === 'contractor') this._refreshPayInvoices(); else this._refreshPayeeParty();
        },

        _refreshPayInvoices() {
          const contractorId = document.getElementById('mPayCon')?.value || '';
          const sel = document.getElementById('mPayInvoice'); if (!sel) return;
          const previous = sel.value;
          const rows = DB.forBuilding('expenses').filter(e => e.contractorId === contractorId)
            .map(e => ({e, balance: Math.max(0, Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0))}))
            .filter(x => x.balance > 0).sort((a,b) => Jalali.compare(a.e.date,b.e.date));
          sel.innerHTML = `<option value="">انتخاب یک فاکتور تسویه‌نشده</option>` + rows.map(x => `<option value="${x.e.id}">${UI.esc(x.e.recordCode||'-')} — ${UI.esc(x.e.title)} | مانده ${Num.money(x.balance)}</option>`).join('');
          if (rows.some(x => x.e.id === previous)) sel.value = previous;
          if (!sel.value && !this._legacyIndependentPaymentEdit) { const amount=document.getElementById('mPayAmt'); if(amount)amount.value=Num.format(0); }
          else this._applyPayInvoiceAmount();
        },

        _applyPayInvoiceAmount() {
          const id = document.getElementById('mPayInvoice')?.value || '';
          const e = DB.state.expenses.find(x => x.id === id);
          if (!e) { this._syncPayInvoiceDescription(); return; }
          const balance = Math.max(0, Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0));
          const amount = document.getElementById('mPayAmt'); if (amount) { amount.value=Num.format(Num.fromBaseRial(balance)); amount.dispatchEvent(new Event('input',{bubbles:true})); }
          this._syncPayInvoiceDescription();
        },

        _syncPayInvoiceDescription() {
          const type = document.getElementById('mPayType')?.value || 'contractor';
          const desc = document.getElementById('mPayDesc'); if (!desc) return;
          if (type === 'contractor') {
            const e = DB.state.expenses.find(x => x.id === document.getElementById('mPayInvoice')?.value);
            const c = DB.state.contractors.find(x => x.id === document.getElementById('mPayCon')?.value);
            if (!e) { if(!this._legacyIndependentPaymentEdit)desc.value=''; return; }
            const balance = Math.max(0, Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0));
            const amount = Num.toBaseRial(document.getElementById('mPayAmt')?.value||0);
            desc.value = `${amount > 0 && amount < balance ? 'پرداخت قسمتی از' : 'تسویه'} فاکتور شماره ${e.invoiceNo||e.recordCode||'-'} (سند ${e.recordCode||'-'}) — ${e.title} به ${c?.name||'پیمانکار'}`;
          } else this._syncPayeeDescription();
        },

        _refreshPayeeParty() {
          const unitId = document.getElementById('mPayUnit')?.value || '';
          const unit = DB.state.units.find(x=>x.id===unitId);
          const sel = document.getElementById('mPayParty'); if (!sel || !unit) return;
          const old = sel.value || this._editingPayeePartyType || '';
          if (unit.tenantId) {
            sel.innerHTML = `<option value="tenant">مستأجر (کارتکس جاری)</option><option value="owner_noncurrent">مالک (کارتکس غیرجاری)</option>`;
            sel.value = old === 'owner_noncurrent' ? old : 'tenant';
          } else {
            sel.innerHTML = `<option value="owner_current">مالک (کارتکس جاری)</option><option value="owner_noncurrent">مالک (کارتکس غیرجاری)</option>`;
            sel.value = old === 'owner_noncurrent' ? old : 'owner_current';
          }
          this._syncPayeeDescription();
        },

        _syncPayeeDescription() {
          const desc = document.getElementById('mPayDesc'); if (!desc) return;
          const unit = DB.state.units.find(x=>x.id===document.getElementById('mPayUnit')?.value);
          const party = document.getElementById('mPayParty')?.value || 'owner_current';
          if (!unit) return;
          const personId = party === 'tenant' ? unit.tenantId : unit.ownerId;
          const person = DB.state.persons.find(x=>x.id===personId);
          desc.value = `پرداخت به ${party==='tenant'?'مستأجر': 'مالک'} ${person?.fullName||''} — واحد ${Num.formatText(unit.unitNumber)}`;
        },

        paymentDetail(id) {
          const p = DB.state.payments.find(x => x.id === id);
          if (!p) return;
          const b = DB.state.buildings.find(x => x.id === p.buildingId);
          const c = DB.state.contractors.find(x => x.id === p.contractorId);
          const u = DB.state.units.find(x => x.id === p.unitId);
          const a = DB.state.accounts.find(x => x.id === p.accountId);
          const payeePerson = p.payerPersonId ? DB.state.persons.find(x=>x.id===p.payerPersonId) : null;
          const payeeName = p.payeeType === 'unit' && u ? `واحد ${Num.formatText(u.unitNumber)} — ${p.payeePartyType==='tenant'?'مستأجر':'مالک'} ${payeePerson?.fullName||''}` : (c?.name || 'متفرقه');

          UI.openModal('رسید رسمی پرداخت وجه', `
            <div class="official-voucher-sheet">
              ${UI.renderOfficialHeader(b, 'شماره سند پرداخت', p.recordCode || p.voucherNo, p.date)}
              <div style="text-align:center;font-weight:800;font-size:15px;margin-bottom:14px;color:#142B4A;">سند و رسید پرداخت وجه</div>
              <div class="voucher-grid">
                <div><strong>دریافت‌کننده وجه:</strong> ${UI.esc(payeeName)}</div>
                <div><strong>حساب / صندوق مبدأ:</strong> ${UI.esc(a?.name || '-')}</div>
                <div><strong>شماره پیگیری / چک:</strong> ${Num.formatText(p.refNo || '-')}</div>
                <div style="grid-column:1 / -1;"><strong>بابت / شرح پرداخت:</strong> ${UI.esc(p.desc || '-')}</div>
              </div>
              <div class="voucher-amount-box">
                <span>مبلغ پرداخت‌شده:</span>
                <span style="font-size:16px;color:#D9534F;">${Num.money(p.amount)}</span>
              </div>
              <div class="no-print" style="margin-bottom:10px;">
                <strong>ضمائم سند:</strong> ${Attachments.renderList(p.attachments)}
              </div>
              <div class="voucher-signatures">
                <div class="signature-box"><span>امضای گیرنده وجه:</span><span></span></div>
                <div class="signature-box" style="text-align:left;"><span>امضاء و مهر مدیریت ساختمان:</span><span></span></div>
              </div>
            </div>
          `, `
            ${p.expensePaymentType==='bulk_settlement' ? `<button type="button" class="btn btn-yellow" onclick="UI.closeModal(); Modals.bulkExpenseSettlementForm('${p.id}')">ویرایش تسویه گروهی</button><button type="button" class="btn btn-danger" onclick="UI.closeModal(); Modals.confirmDeleteBulkExpenseSettlement('${p.id}')">حذف تسویه گروهی</button>` : (p.expenseId || p.expensePaymentType ? '<span style="font-size:11px;color:var(--text-muted);">این سند به فاکتور تکی متصل است و از داخل همان فاکتور مدیریت می‌شود.</span>' : `<button type="button" class="btn btn-yellow" onclick="UI.closeModal(); Modals.paymentForm('${p.id}')">ویرایش سند</button><button type="button" class="btn btn-danger" onclick="UI.closeModal(); Actions.confirmDeleteRecord('payments','${p.id}')">حذف سند</button>`)}
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ رسید پرداخت</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `);
        },

        expenseForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const e = id ? DB.state.expenses.find(x => x.id === id) : null;
          const groups = [...DB.state.expenseGroups]
            .filter(g => g.active !== false || g.id === e?.groupId)
            .sort((a, z) => Num.toLatin(a.code).localeCompare(Num.toLatin(z.code)));

          const currentGroups = groups.filter(g => {
            const c = parseInt(Num.toLatin(g.code), 10);
            return c < 300 || c >= 330;
          });
          const nonCurrentGroups = groups.filter(g => {
            const c = parseInt(Num.toLatin(g.code), 10);
            return c >= 300 && c < 330;
          });

          const selGrpId = e?.groupId || currentGroups[0]?.id || groups[0]?.id || '';
          const contractors = DB.state.contractors.filter(c => c.active !== false || c.id === e?.contractorId);
          const accounts = DB.forBuilding('accounts').filter(a => a.active !== false);

          const renderGroupOptions = () => {
            let optHtml = `<optgroup label="هزینه‌های روزمره، جاری و بانکی">`;
            currentGroups.forEach(g => {
              optHtml += `<option value="${g.id}" ${selGrpId === g.id ? 'selected' : ''}>${Num.formatText(g.code)} - ${UI.esc(g.title)}</option>`;
            });
            optHtml += `</optgroup>`;
            if (nonCurrentGroups.length > 0) {
              optHtml += `<optgroup label="هزینه‌های غیرجاری (بازسازی و خرید سرمایه‌ای)">`;
              nonCurrentGroups.forEach(g => {
                optHtml += `<option value="${g.id}" ${selGrpId === g.id ? 'selected' : ''}>${Num.formatText(g.code)} - ${UI.esc(g.title)}</option>`;
              });
              optHtml += `</optgroup>`;
            }
            return optHtml;
          };

          UI.openModal(e ? `ویرایش هزینه / فاکتور (${e.recordCode || ''})` : 'ثبت هزینه / فاکتور جدید', `
            <div class="form-grid">
              <div class="form-group">
                <label>۱. گروه هزینه *</label>
                <select id="mExpGroup" class="form-control" onchange="Modals._filterHeadsByGroup('${e?.headId || ''}')">
                  ${renderGroupOptions()}
                </select>
              </div>
              <div class="form-group">
                <label>۲. سرفصل هزینه *</label>
                <select id="mExpHead" class="form-control" onchange="Modals._applyHeadAllocationDefault()"></select>
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>۳. عنوان دقیق هزینه / شرح فاکتور *</label>
                <input type="text" id="mExpTitle" class="form-control" value="${UI.esc(e?.title || '')}" placeholder="مثال: تعویض کنتاکتور تابلو آسانسور" />
              </div>
              <div class="form-group">
                <label>پیمانکار / فروشنده</label>
                <select id="mExpCon" class="form-control">
                  <option value="">-- خرید متفرقه / بدون پیمانکار --</option>
                  ${contractors.map(c => `<option value="${c.id}" ${e?.contractorId === c.id ? 'selected' : ''}>${UI.esc(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>تاریخ فاکتور *</label>
                ${Jalali.renderField('mExpDate', e?.date || Jalali.todayStr(), true)}
              </div>
              <div class="form-group">
                <label>مبلغ کل هزینه / فاکتور *</label>
                ${Num.renderMoneyInput('mExpAmt', e?.amount || 0, true)}
              </div>
              <div class="form-group">
                <label>مبلغ بیعانه پرداختی (اختیاری)</label>
                ${Num.renderMoneyInput('mExpPaidAmt', e?.depositAmount || 0)}
              </div>
              <div class="form-group">
                <label>حساب بانکی / صندوق پرداخت (در صورت پرداخت)</label>
                <select id="mExpAcc" class="form-control">
                  <option value="">-- بدون پرداخت نقدی (ثبت بستانکاری پیمانکار) --</option>
                  ${accounts.map(a => `<option value="${a.id}" ${e?.accountId === a.id ? 'selected' : ''}>${UI.esc(a.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>شماره فاکتور فروشنده</label>
                <input type="text" id="mExpInvNo" class="form-control" value="${Num.formatText(e?.invoiceNo || '')}" />
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>توضیحات تکمیلی</label>
                <input type="text" id="mExpDesc" class="form-control" value="${UI.esc(String(e?.desc || '').replace(/\n?\[یادداشت سیستمی:[\s\S]*?\]$/, ''))}" />
              </div>
              <div class="form-group">
                <label>روش تسهیم این هزینه</label>
                <select id="mExpAllocMethod" class="form-control">
                  <option value="equal" ${((e?.allocationMethod || DB.state.expenseHeads.find(h => h.id === e?.headId)?.defaultAllocationMethod || 'equal') === 'equal') ? 'selected' : ''}>مساوی بین واحدها</option>
                  <option value="area" ${((e?.allocationMethod || DB.state.expenseHeads.find(h => h.id === e?.headId)?.defaultAllocationMethod) === 'area') ? 'selected' : ''}>بر اساس متراژ</option>
                  <option value="residents" ${((e?.allocationMethod || DB.state.expenseHeads.find(h => h.id === e?.headId)?.defaultAllocationMethod) === 'residents') ? 'selected' : ''}>بر اساس تعداد ساکنان</option>
                  <option value="parking" ${((e?.allocationMethod || DB.state.expenseHeads.find(h => h.id === e?.headId)?.defaultAllocationMethod) === 'parking') ? 'selected' : ''}>بر اساس تعداد پارکینگ</option>
                </select>
                <small style="color:var(--text-muted);">روش پیشنهادی سرفصل به‌صورت پیش‌فرض انتخاب می‌شود و برای همین سند قابل تغییر است.</small>
              </div>
              <div class="form-group">
                <label>مسئول پرداخت این هزینه</label>
                <select id="mExpResponsible" class="form-control">
                  <option value="owner" ${(e?.responsibleType || DB.state.expenseHeads.find(h => h.id === e?.headId)?.defaultResponsibleType || 'resident') === 'owner' ? 'selected' : ''}>مالک</option>
                  <option value="resident" ${(e?.responsibleType || DB.state.expenseHeads.find(h => h.id === e?.headId)?.defaultResponsibleType || 'resident') === 'resident' ? 'selected' : ''}>ساکن واحد (مستأجر؛ در نبود مستأجر مالک)</option>
                </select>
                <small style="color:var(--text-muted);">پیش‌فرض از سرفصل هزینه فراخوانی می‌شود؛ «ساکن واحد» در واحد استیجاری مستأجر و در واحد غیر‌استیجاری مالک است. هزینه‌های سرمایه‌ای بر عهده مالک باقی می‌مانند.</small>
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>پیوست تصویر فاکتور (اختیاری)</label>
                <input type="file" id="mExpFiles" class="form-control" multiple />
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveExpense('${id || ''}')">ذخیره هزینه / فاکتور</button>
          `);

          this._preserveExpenseOverridesOnce = Boolean(e);
          this._filterHeadsByGroup(e?.headId || '');
        },

        _applyHeadAllocationDefault() {
          const headId = document.getElementById('mExpHead')?.value || '';
          const head = DB.state.expenseHeads.find(h => h.id === headId);
          const method = document.getElementById('mExpAllocMethod');
          const group = DB.state.expenseGroups.find(g => g.id === (document.getElementById('mExpGroup')?.value || ''));
          const responsible = document.getElementById('mExpResponsible');
          if (this._preserveExpenseOverridesOnce) {
            this._preserveExpenseOverridesOnce = false;
            if (group?.categoryType === 'non_current' && responsible) responsible.value = 'owner';
            return;
          }
          if (method && head?.defaultAllocationMethod) method.value = head.defaultAllocationMethod;
          if (responsible) responsible.value = group?.categoryType === 'non_current' ? 'owner' : (head?.defaultResponsibleType || 'resident');
        },

        _filterHeadsByGroup(selectedHeadId = '') {
          const grpId = document.getElementById('mExpGroup')?.value || '';
          const headSel = document.getElementById('mExpHead');
          if (!headSel) return;
          const heads = [...DB.state.expenseHeads]
            .filter(h => (h.groupId === grpId || h.id === 'eh_220_003') && (h.active !== false || h.id === selectedHeadId))
            .sort((a, z) => {
              // قرار دادن سرفصل‌های همان گروه در ابتدا و «سایر هزینه‌های تأییدشده» همیشه در دسترس
              if (a.groupId === grpId && z.groupId !== grpId) return -1;
              if (a.groupId !== grpId && z.groupId === grpId) return 1;
              return Num.toLatin(a.code).localeCompare(Num.toLatin(z.code));
            });

          headSel.innerHTML = heads.length === 0
            ? `<option value="">-- سرفصلی برای این گروه تعریف نشده --</option>`
            : heads.map(h => `<option value="${h.id}" ${h.id === selectedHeadId ? 'selected' : ''}>${Num.formatText(h.code)} - ${UI.esc(h.title)}</option>`).join('');
          this._applyHeadAllocationDefault();
        },

        expenseDetail(id) {
          const e = DB.state.expenses.find(x => x.id === id);
          if (!e) return;
          const b = DB.state.buildings.find(x => x.id === e.buildingId);
          const g = DB.state.expenseGroups.find(x => x.id === e.groupId);
          const h = DB.state.expenseHeads.find(x => x.id === e.headId);
          const c = DB.state.contractors.find(x => x.id === e.contractorId);
          const paidAmount = Number(e.paidAmount || 0);
          const outstandingAmount = Math.max(0, Number(e.amount || 0) + Number(e.carriedIn||0) - paidAmount - Number(e.carriedOut||0));
          const isPaid = outstandingAmount <= 0;

          UI.openModal('جزئیات هزینه / فاکتور', `
            <div class="official-voucher-sheet">
              ${UI.renderOfficialHeader(b, 'شماره سند هزینه', e.recordCode || '-', e.date)}
              <div style="text-align:center;font-weight:800;font-size:15px;margin-bottom:14px;color:#142B4A;">سند ثبت هزینه و فاکتور</div>
              <div class="voucher-grid">
                <div><strong>عنوان هزینه:</strong> ${UI.esc(e.title)}</div>
                <div><strong>پیمانکار / فروشنده:</strong> ${UI.esc(c?.name || 'متفرقه')}</div>
                <div><strong>سرگروه هزینه:</strong> ${UI.esc(g ? `${Num.formatText(g.code)} - ${g.title}` : '-')}</div>
                <div><strong>سرفصل هزینه:</strong> ${UI.esc(h ? `${Num.formatText(h.code)} - ${h.title}` : '-')}</div>
                <div><strong>شماره فاکتور فروشنده:</strong> ${Num.formatText(e.invoiceNo || '-')}</div>
                <div><strong>وضعیت تسویه:</strong> ${isPaid ? 'تسویه‌شده' : (paidAmount > 0 ? 'دارای بیعانه / مانده‌دار' : 'بستانکار / در انتظار پرداخت')}</div>
                <div><strong>بیعانه پرداختی:</strong> ${Num.money(paidAmount)}</div>
                <div><strong>مانده قابل پرداخت:</strong> ${Num.money(outstandingAmount)}</div>
                <div style="grid-column:1 / -1;"><strong>توضیحات ثبتی:</strong> ${UI.esc(e.desc || '-')}</div>
              </div>
              <div class="voucher-amount-box">
                <span>مبلغ کل فاکتور:</span>
                <span style="font-size:16px;color:#D9534F;">${Num.money(e.amount)}</span>
              </div>
              <div class="no-print" style="margin-bottom:10px;">
                <strong>ضمائم فاکتور:</strong> ${Attachments.renderList(e.attachments)}
              </div>
            </div>
          `, `
            ${outstandingAmount > 0 && e.contractorId ? `<button type="button" class="btn btn-teal" onclick="UI.closeModal(); Modals.expenseSettlementForm('${e.id}')">تسویه فاکتور</button>` : ''}
            <button type="button" class="btn btn-outline" onclick="Modals.expenseAllocationDetail('${e.id}')">مشاهده نحوه تسهیم بین واحدها</button>
            <button type="button" class="btn btn-yellow" onclick="UI.closeModal(); Modals.expenseForm('${e.id}')">ویرایش سند</button>
            <button type="button" class="btn btn-danger" onclick="UI.closeModal(); Actions.confirmDeleteRecord('expenses','${e.id}')">حذف سند</button>
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ سند هزینه</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `);
        },

        expenseAllocationDetail(id) {
          const e=DB.state.expenses.find(x=>x.id===id); if(!e)return;
          const units=DB.forBuilding('units',e.buildingId);
          const alloc=Array.isArray(e.allocations)?e.allocations:[];
          const head=DB.state.expenseHeads.find(h=>h.id===e.headId);
          const method=e.allocationMethod==='area'?'بر اساس متراژ':e.allocationMethod==='residents'?'بر اساس تعداد ساکنان':e.allocationMethod==='parking'?'بر اساس تعداد پارکینگ':'مساوی بین واحدها';
          const defaultMethod=head?.defaultAllocationMethod==='area'?'بر اساس متراژ':head?.defaultAllocationMethod==='residents'?'بر اساس تعداد ساکنان':head?.defaultAllocationMethod==='parking'?'بر اساس تعداد پارکینگ':'مساوی بین واحدها';
          const responsible=x=>x==='tenant'?'مستأجر':x==='owner'?'مالک':'واحد';
          UI.openModal('ریز تسهیم هزینه بین واحدها',`
            <div class="card" style="padding:12px;margin-bottom:10px;"><div><strong>هزینه:</strong> ${UI.esc(e.title)}</div><div><strong>روش تسهیم:</strong> ${method}</div><div><strong>روش پیش‌فرض سرفصل:</strong> ${defaultMethod}</div><div><strong>روش ثبت‌شده:</strong> ${method}</div><div><strong>مسئول پیش‌فرض سرفصل:</strong> ${head?.defaultResponsibleType==='owner'?'مالک':'ساکن واحد'}</div><div><strong>مسئول انتخاب‌شده:</strong> ${e.responsibleType==='owner'?'مالک':'ساکن واحد'}</div><div><strong>مبلغ کل:</strong> ${Num.money(e.amount)}</div><div><strong>توضیحات ثبتی:</strong> ${UI.esc(e.desc||'-')}</div></div>
            <div class="table-wrap"><table><thead><tr><th>ردیف</th><th>واحد</th><th>متراژ</th><th>تعداد ساکنان</th><th>تعداد پارکینگ</th><th>مسئول پرداخت</th><th>سهم هزینه</th></tr></thead><tbody>${alloc.map((a,i)=>{const u=units.find(x=>x.id===a.unitId);return `<tr><td>${Num.format(i+1)}</td><td>واحد ${Num.formatText(u?.unitNumber||'-')}</td><td>${Num.format(u?.area||0)} متر</td><td>${Num.format(u?.residentsCount||0)}</td><td>${Num.format(u?.parkingCount||0)}</td><td>${responsible(a.responsibleType)}</td><td><strong>${Num.money(a.amount)}</strong></td></tr>`;}).join('')||'<tr><td colspan="7">برای این سند ریز تسهیم ثبت نشده است.</td></tr>'}</tbody><tfoot><tr><td colspan="6">جمع سهم واحدها</td><td>${Num.money(alloc.reduce((sum,a)=>sum+Number(a.amount||0),0))}</td></tr></tfoot></table></div>
          `,`<button class="btn btn-primary" onclick="UI.printCurrentModal()">چاپ ریز تسهیم</button><button class="btn btn-outline" onclick="UI.handleModalBack()">بازگشت به سند</button>`,true);
        },

        confirmDeleteBulkExpenseSettlement(id) {
          const p=DB.state.payments.find(x=>x.id===id&&x.expensePaymentType==='bulk_settlement');if(!p)return;
          UI.openModal('تأیید حذف تسویه گروهی',`<p>آیا از حذف سند <strong>${UI.esc(p.recordCode||'-')}</strong> و بازگرداندن مانده فاکتورهای مرتبط اطمینان دارید؟</p><p style="font-size:12px;color:var(--danger);">با تأیید، گردش حساب بانکی و مانده فاکتورها به وضعیت پیش از این تسویه بازمی‌گردد.</p>`,`<button class="btn btn-outline" onclick="UI.handleModalBack()">انصراف</button><button class="btn btn-danger" onclick="Actions.deleteBulkExpenseSettlement('${id}')">حذف و بازگردانی</button>`);
        },

        bulkExpenseSettlementForm(id = null) {
          const b=DB.activeBuilding();if(!b)return;
          const existing=id?DB.state.payments.find(p=>p.id===id&&p.expensePaymentType==='bulk_settlement'):null;
          const contractors=DB.state.contractors.filter(c=>c.active!==false || c.id===existing?.contractorId);
          this._bulkEditingPaymentId=existing?.id||null;
          this._bulkPreserveAmountOnce=Boolean(existing);
          UI.openModal(existing?'ویرایش تسویه گروهی فاکتورهای پیمانکار':'تسویه گروهی فاکتورهای پیمانکار',`
            <div class="payment-layout">
              <div class="payment-form-topbar">
                <div class="payment-top-actions"><button type="button" class="payment-nav-btn" onclick="UI.closeModal()">×</button><button type="button" class="payment-nav-btn" onclick="UI.handleModalBack()">←</button></div>
                <div class="payment-form-caption">تسویه گروهی فاکتورهای پیمانکار</div>
              </div>
              <div class="form-grid">
                <div class="form-group payment-type"><label>نوع دریافت‌کننده وجه *</label><input class="form-control" readonly value="پیمانکار / فروشنده" /></div>
                <div class="form-group payment-con"><label>پیمانکار / فروشنده *</label><select id="mBulkCon" class="form-control" onchange="Modals._renderBulkExpenseInvoices()"><option value="">انتخاب پیمانکار</option>${contractors.map(c=>`<option value="${c.id}" ${existing?.contractorId===c.id?'selected':''}>${UI.esc(c.name)}</option>`).join('')}</select></div>
                <div class="form-group payment-invoices"><div class="payment-charge-heading" style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;"><label style="margin:0;">فاکتورهای تسویه‌نشده</label><button type="button" class="btn btn-outline btn-sm" onclick="Modals._toggleBulkInvoiceSelection(true)">انتخاب همه فاکتورها</button></div><div id="mBulkInvoices" class="payment-invoice-list"><span style="color:var(--text-muted);">ابتدا پیمانکار را انتخاب کنید.</span></div></div>
                <div class="form-group payment-date"><label>تاریخ پرداخت *</label>${Jalali.renderField('mBulkDate',existing?.date||Jalali.todayStr(),true)}</div>
                <div class="form-group payment-amount"><label>مبلغ پرداختی *</label>${Num.renderMoneyInput('mBulkAmount',existing?.amount||0,true)}</div>
                <div class="form-group payment-account"><label>حساب بانکی / صندوق مبدأ *</label><select id="mBulkAccount" class="form-control"><option value="">انتخاب حساب</option>${DB.forBuilding('accounts').filter(a=>a.active!==false||a.id===existing?.accountId).map(a=>`<option value="${a.id}" ${existing?.accountId===a.id?'selected':''}>${UI.esc(a.name)}</option>`).join('')}</select></div>
                <div class="form-group payment-method"><label>روش پرداخت</label><select id="mBulkMethod" class="form-control"><option value="نقدی" ${existing?.method==='نقدی'?'selected':''}>نقدی</option><option value="کارت به کارت / انتقال بانکی" ${existing?.method==='کارت به کارت / انتقال بانکی'?'selected':''}>کارت به کارت / انتقال بانکی</option><option value="چک" ${existing?.method==='چک'?'selected':''}>چک</option><option value="دستگاه کارتخوان (POS)" ${existing?.method==='دستگاه کارتخوان (POS)'?'selected':''}>دستگاه کارتخوان (POS)</option></select></div>
                <div class="form-group payment-ref"><label>شماره پیگیری / ارجاع</label><input id="mBulkRefNo" class="form-control" value="${Num.formatText(existing?.refNo||'')}" /></div>
                <div class="form-group payment-desc"><label>توضیحات / بابت *</label><input id="mBulkDesc" class="form-control" value="${UI.esc(existing?.desc||'تسویه گروهی فاکتورهای پیمانکار')}" /></div>
                <div class="form-group payment-files"><label>پیوست فیش / تصویر رسید (اختیاری)</label><input type="file" id="mBulkFiles" class="form-control" multiple /></div>
                <div class="form-group payment-invoices"><div id="mBulkTotal" style="font-weight:800;color:var(--navy);">جمع مانده فاکتورهای انتخاب‌شده: ۰</div><small style="color:var(--text-muted);">مبلغ پرداختی به ترتیب تاریخ به فاکتورهای انتخاب‌شده تخصیص می‌یابد.</small></div>
              </div>
            </div>
          `,`<button class="btn btn-outline" onclick="UI.closeModal()">انصراف</button><button class="btn btn-teal" onclick="Actions.saveBulkExpenseSettlement('${id||''}')">${existing?'ذخیره اصلاحات':'ثبت سند پرداخت گروهی'}</button>`,true);
          if(existing) this._renderBulkExpenseInvoices((existing.invoiceAllocations||[]).map(a=>a.expenseId));
          else if(document.getElementById('mBulkCon')?.value) this._renderBulkExpenseInvoices();
        },

        _renderBulkExpenseInvoices(keepIds = null) {
          const contractorId=document.getElementById('mBulkCon')?.value||'';
          const box=document.getElementById('mBulkInvoices');if(!box)return;
          const editing=DB.state.payments.find(p=>p.id===this._bulkEditingPaymentId);
          const restore=new Map((editing?.invoiceAllocations||[]).map(a=>[a.expenseId,Number(a.amountApplied||0)]));
          const selectedIds=keepIds || (editing?.invoiceAllocations||[]).map(a=>a.expenseId);
          const list=DB.forBuilding('expenses').filter(e=>e.contractorId===contractorId).map(e=>({e,balance:Math.max(0,Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0)+Number(restore.get(e.id)||0))})).filter(x=>x.balance>0).sort((a,z)=>Jalali.compare(a.e.date,z.e.date));
          if(!list.length){box.innerHTML='<span style="color:var(--text-muted);">برای این پیمانکار فاکتور تسویه‌نشده‌ای وجود ندارد.</span>';const amount=document.getElementById('mBulkAmount');if(amount)amount.value=Num.format(0);const total=document.getElementById('mBulkTotal');if(total)total.textContent='جمع مانده فاکتورها: ۰';return;}
          box.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>فاکتورهای دارای مانده</strong><span style="font-size:11px;color:var(--text-muted);">${Num.format(list.length)} فاکتور</span></div>${list.map(({e,balance})=>`<label style="display:flex;gap:8px;align-items:center;padding:7px 3px;border-bottom:1px solid var(--border-color);font-size:12px;"><input type="checkbox" class="mBulkInvoiceCheck" value="${e.id}" ${selectedIds.includes(e.id)?'checked':''} onchange="Modals._updateBulkExpenseTotal()" /><span style="flex:1;">${UI.esc(e.recordCode||'-')} — ${UI.esc(e.title)} <small style="color:var(--text-muted);">(${Num.formatText(e.date)})</small></span><strong>${Num.money(balance)}</strong></label>`).join('')}`;
          this._updateBulkExpenseTotal();
        },

        _toggleBulkInvoiceSelection(checked) {
          document.querySelectorAll('#mBulkInvoices .mBulkInvoiceCheck').forEach(el=>el.checked=checked);
          this._updateBulkExpenseTotal();
        },

        _updateBulkExpenseTotal() {
          const ids=[...document.querySelectorAll('#mBulkInvoices .mBulkInvoiceCheck:checked')].map(x=>x.value);
          const editing=DB.state.payments.find(p=>p.id===this._bulkEditingPaymentId);
          const restore=new Map((editing?.invoiceAllocations||[]).map(a=>[a.expenseId,Number(a.amountApplied||0)]));
          const selected=DB.state.expenses.filter(e=>ids.includes(e.id));
          const total=selected.reduce((sum,e)=>sum+Math.max(0,Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0)+Number(restore.get(e.id)||0)),0);
          const amount=document.getElementById('mBulkAmount');if(amount){if(this._bulkPreserveAmountOnce)this._bulkPreserveAmountOnce=false;else amount.value=Num.format(Num.fromBaseRial(total));}
          const totalEl=document.getElementById('mBulkTotal');if(totalEl)totalEl.textContent=`جمع مانده فاکتورهای انتخاب‌شده: ${Num.money(total)}`;
        },

        expenseSettlementForm(id) {
          const e=DB.state.expenses.find(x=>x.id===id); if(!e)return;
          const accounts=DB.forBuilding('accounts',e.buildingId).filter(a=>a.active!==false);
          const contractor=DB.state.contractors.find(c=>c.id===e.contractorId);
          const outstanding=Math.max(0,Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0));
          UI.openModal('تسویه فاکتور پیمانکار',`
            <div class="form-grid">
              <div class="form-group" style="grid-column:1/-1;"><label>پیمانکار</label><input class="form-control" readonly value="${UI.esc(contractor?.name||'-')}" /></div>
              <div class="form-group" style="grid-column:1/-1;"><label>فاکتور</label><input class="form-control" readonly value="${UI.esc(`${e.recordCode||''} — ${e.title}`)}" /></div>
              <div class="form-group"><label>مبلغ کل فاکتور</label><input class="form-control" readonly value="${Num.money(e.amount)}" /></div>
              <div class="form-group"><label>بیعانه و پرداخت قبلی</label><input class="form-control" readonly value="${Num.money(e.paidAmount||0)}" /></div>
              <div class="form-group"><label>مانده فاکتور</label><input class="form-control" readonly value="${Num.money(outstanding)}" /></div>
              <div class="form-group"><label>تاریخ پرداخت *</label>${Jalali.renderField('mExpSettleDate',Jalali.todayStr(),true)}</div>
              <div class="form-group"><label>مبلغ پرداختی *</label>${Num.renderMoneyInput('mExpSettleAmount',outstanding,true)}</div>
              <div class="form-group"><label>حساب بانکی / صندوق پرداخت *</label><select id="mExpSettleAccount" class="form-control"><option value="">انتخاب حساب</option>${accounts.map(a=>`<option value="${a.id}">${UI.esc(a.name)}</option>`).join('')}</select></div>
              <div class="form-group" style="grid-column:1/-1;"><label>شرح پرداخت</label><input id="mExpSettleDesc" class="form-control" value="تسویه / پرداخت بخشی از فاکتور ${UI.esc(e.recordCode||'')}" /></div>
            </div>
          `,`<button class="btn btn-outline" onclick="UI.closeModal()">انصراف</button><button class="btn btn-teal" onclick="Actions.saveExpenseSettlement('${id}')">ثبت پرداخت فاکتور</button>`);
        },

        chargeDetail(id) {
          const c = DB.state.charges.find(x => x.id === id);
          if (!c) return;
          const b = DB.state.buildings.find(x => x.id === c.buildingId);
          const u = DB.state.units.find(x => x.id === c.unitId);
          const owner = u ? DB.state.persons.find(p => p.id === u.ownerId) : null;

          UI.openModal('مشاهده سند صدور شارژ', `
            <div class="official-voucher-sheet">
              ${UI.renderOfficialHeader(b, 'شماره سند شارژ', c.recordCode || '-', c.issueDate)}
              <div style="text-align:center;font-weight:800;font-size:15px;margin-bottom:14px;color:#142B4A;">قبض و سند صدور شارژ واحد</div>
              <div class="voucher-grid">
                <div><strong>واحد:</strong> واحد ${Num.formatText(u?.unitNumber || '-')}</div>
                <div><strong>مالک:</strong> ${UI.esc(owner?.fullName || '-')}</div>
                <div><strong>عنوان شارژ:</strong> ${UI.esc(c.title)}</div>
                <div><strong>نوع شارژ:</strong> ${UI.esc(c.chargeType || 'شارژ ماهانه')}</div>
                <div><strong>تاریخ صدور:</strong> ${Num.formatText(c.issueDate)}</div>
                <div><strong>تاریخ سررسید:</strong> ${Num.formatText(c.dueDate || '-')}</div>
              </div>
              <div class="voucher-amount-box">
                <span>مبلغ شارژ صادرشده:</span>
                <span style="font-size:16px;color:#142B4A;">${Num.money(c.amount)}</span>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-yellow" onclick="UI.closeModal(); Modals.chargeEditForm('${c.id}')">ویرایش سند</button>
            <button type="button" class="btn btn-danger" onclick="UI.closeModal(); Actions.confirmDeleteRecord('charges','${c.id}')">حذف سند</button>
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ قبض شارژ</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `);
        },

        discountDetail(id) {
          const d = DB.state.discounts.find(x => x.id === id);
          if (!d) return;
          const b = DB.state.buildings.find(x => x.id === d.buildingId);
          const u = DB.state.units.find(x => x.id === d.unitId);

          UI.openModal('مشاهده سند تخفیف / تعدیل', `
            <div class="official-voucher-sheet">
              ${UI.renderOfficialHeader(b, 'شماره سند تخفیف', d.recordCode || '-', d.date)}
              <div style="text-align:center;font-weight:800;font-size:15px;margin-bottom:14px;color:#142B4A;">سند تخفیف و تعدیل شارژ</div>
              <div class="voucher-grid">
                <div><strong>واحد مشمول:</strong> واحد ${Num.formatText(u?.unitNumber || '-')}</div>
                <div><strong>تاریخ ثبت:</strong> ${Num.formatText(d.date)}</div>
                <div><strong>مبلغ پایه مشمول تخفیف:</strong> ${Num.money(d.originalAmount)}</div>
                <div><strong>درصد تخفیف:</strong> ${Num.format(d.percent)}٪</div>
                <div><strong>مبلغ تخفیف:</strong> ${Num.money(d.discountAmount)}</div>
                <div><strong>مبلغ نهایی پس از تخفیف:</strong> ${Num.money(d.netAmount)}</div>
                <div style="grid-column:1 / -1;"><strong>علت / توضیحات:</strong> ${UI.esc(d.reason || '-')}</div>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-yellow" onclick="UI.closeModal(); Modals.discountForm('${d.id}')">ویرایش سند</button>
            <button type="button" class="btn btn-danger" onclick="UI.closeModal(); Actions.confirmDeleteRecord('discounts','${d.id}')">حذف سند</button>
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ سند</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `);
        },

        transferDetail(id) {
          const t = DB.state.transfers.find(x => x.id === id);
          if (!t) return;
          const b = DB.state.buildings.find(x => x.id === t.buildingId);
          const fa = DB.state.accounts.find(a => a.id === t.fromAccountId);
          const ta = DB.state.accounts.find(a => a.id === t.toAccountId);

          UI.openModal('مشاهده سند انتقال بین حساب‌ها', `
            <div class="official-voucher-sheet">
              ${UI.renderOfficialHeader(b, 'شماره سند انتقال', t.recordCode || '-', t.date)}
              <div style="text-align:center;font-weight:800;font-size:15px;margin-bottom:14px;color:#142B4A;">سند انتقال داخلی بین حساب‌های ساختمان</div>
              <div class="voucher-grid">
                <div><strong>حساب مبدأ:</strong> ${UI.esc(fa?.name || '-')}</div>
                <div><strong>حساب مقصد:</strong> ${UI.esc(ta?.name || '-')}</div>
                <div style="grid-column:1 / -1;"><strong>شرح انتقال:</strong> ${UI.esc(t.desc || '-')}</div><div style="grid-column:1 / -1;"><strong>ضمائم:</strong> ${Attachments.renderList(t.attachments||[])}</div>
              </div>
              <div class="voucher-amount-box">
                <span>مبلغ انتقال:</span>
                <span style="font-size:16px;color:#189588;">${Num.money(t.amount)}</span>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-orange" onclick="UI.closeModal(); Modals.transferForm('${t.id}')">ویرایش سند</button>
            <button type="button" class="btn btn-danger" onclick="UI.closeModal(); Actions.confirmDeleteRecord('transfers','${t.id}')">حذف سند</button>
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ سند</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `);
        },

        openJournalSourceDoc(collectionName, recordId) {
          // باز کردن اصل سند مالی از دفتر روزنامه با دسترسی کامل به مشاهده، ویرایش و حذف (اصلاح شماره ۸ و ۱۹)
          if (collectionName === 'receipts') return this.receiptDetail(recordId);
          if (collectionName === 'payments') return this.paymentDetail(recordId);
          if (collectionName === 'expenses') return this.expenseDetail(recordId);
          if (collectionName === 'charges') return this.chargeDetail(recordId);
          if (collectionName === 'discounts') return this.discountDetail(recordId);
          if (collectionName === 'transfers') return this.transferDetail(recordId);
          if (collectionName === 'personTransfers') return this.personTransferDetail(recordId);
          UI.toast('سند مورد نظر یافت نشد.', 'error');
        },

        personTransferForm() {
          const b = DB.activeBuilding(); if (!b) return;
          const units = DB.forBuilding('units').filter(u => u.active !== false);
          const unitOptions = (selected='') => units.map(u=>`<option value="${u.id}" ${selected===u.id?'selected':''}>واحد ${Num.formatText(u.unitNumber)}</option>`).join('');
          const partyOptions = (unitId, selected='owner') => {
            const u=units.find(x=>x.id===unitId), owner=DB.state.persons.find(p=>p.id===u?.ownerId), tenant=u?.tenantId?DB.state.persons.find(p=>p.id===u.tenantId):null;
            return `<option value="owner" ${selected==='owner'?'selected':''}>مالک — ${UI.esc(owner?.fullName||'تعریف‌نشده')}</option>${tenant?`<option value="tenant" ${selected==='tenant'?'selected':''}>مستأجر — ${UI.esc(tenant.fullName||'')}</option>`:''}`;
          };
          const ledgers=[['charge','کارتکس مالی جاری'],['current','کارتکس تسهیم هزینه‌های جاری'],['capital','کارتکس مالی غیرجاری'],['capitalCost','کارتکس تسهیم هزینه‌های غیرجاری']];
          const ledgerOptions=(unitId,party='owner',selected='')=>{
            const allowed=party==='tenant'?ledgers.slice(0,2):ledgers.slice(2);
            return allowed.map(([id,label])=>`<option value="${id}" ${selected===id?'selected':''}>${label}</option>`).join('');
          };
          UI.openModal('ثبت انتقال بدهی / طلب بین اشخاص', `
            <div class="form-grid">
              <div class="form-group"><label>نوع انتقال *</label><select id="mPtKind" class="form-control" disabled><option value="debt">تشخیص خودکار</option><option value="claim">تشخیص خودکار</option></select></div>
              <div class="form-group"><label>تاریخ سند *</label>${Jalali.renderField('mPtDate',Jalali.todayStr(),true)}</div>
              <div class="form-group"><label>از واحد *</label><select id="mPtFromUnit" class="form-control" onchange="Modals._refreshPersonTransferParties()">${unitOptions()}</select></div>
              <div class="form-group"><label>شخص مبدأ *</label><select id="mPtFromParty" class="form-control" onchange="Modals._refreshPersonTransferLedgers()">${partyOptions(units[0]?.id)}</select></div>
              <div class="form-group"><label>کارتکس مبدأ *</label><select id="mPtFromLedger" class="form-control" onchange="Modals._updatePersonTransferBalance()">${ledgerOptions(units[0]?.id,'owner','capital')}</select></div>
              <div class="form-group"><label>به واحد *</label><select id="mPtToUnit" class="form-control" onchange="Modals._refreshPersonTransferParties()">${unitOptions(units[1]?.id||units[0]?.id)}</select></div>
              <div class="form-group"><label>شخص مقصد *</label><select id="mPtToParty" class="form-control" onchange="Modals._refreshPersonTransferDestinationLedger()">${partyOptions(units[1]?.id||units[0]?.id)}</select></div>
              <div class="form-group"><label>کارتکس مقصد *</label><select id="mPtToLedger" class="form-control">${ledgerOptions(units[1]?.id||units[0]?.id,'owner','capital')}</select></div>
              <div class="form-group"><label>مبلغ انتقال *</label>${Num.renderMoneyInput('mPtAmount',0,true)}</div>
              <div class="form-group"><label>مانده کارتکس مبدأ</label><input id="mPtBalance" class="form-control" readonly value="0" /></div>
              <div class="form-group" style="grid-column:1/-1;"><label>شرح و علت انتقال *</label><input id="mPtDesc" class="form-control" placeholder="شرح انتقال به‌صورت خودکار تکمیل می‌شود" /></div>
              <div class="form-group" style="grid-column:1/-1;"><label>پیوست ضمائم</label><input id="mPtFiles" class="form-control" type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" /></div>
              <div class="form-group" style="grid-column:1/-1;"><small style="color:var(--text-muted);">کارتکس‌های ۱ و ۲ برای مستأجر و کارتکس‌های ۳ و ۴ برای مالک فعال هستند. مبلغ پیشنهادی برابر مانده قابل انتقال است و قابل ویرایش می‌باشد.</small></div>
            </div>
          `, `<button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button><button type="button" class="btn btn-teal" onclick="Actions.savePersonTransfer()">ثبت سند انتقال</button>`, true);
          this._refreshPersonTransferParties();
        },

        _personTransferLedger(unitId, ledgerId) {
          const map={charge:()=>FinanceEngine.getUnitLedger(unitId),current:()=>FinanceEngine.getCurrentCostLedger(unitId),capital:()=>FinanceEngine.getCapitalLedger(unitId),capitalCost:()=>FinanceEngine.getNonCurrentCostLedger(unitId)};
          const data=map[ledgerId]?.()||{balance:0};
          return {data, normalized:ledgerId==='current'||ledgerId==='capitalCost'?-Number(data.balance||0):Number(data.balance||0)};
        },

        _refreshPersonTransferParties() {
          const units=DB.forBuilding('units').filter(u=>u.active!==false);
          [['mPtFromUnit','mPtFromParty','mPtFromLedger'],['mPtToUnit','mPtToParty','mPtToLedger']].forEach(([uId,pId,lId])=>{
            const unitId=document.getElementById(uId)?.value, sel=document.getElementById(pId), led=document.getElementById(lId), u=units.find(x=>x.id===unitId);
            if(!sel||!u)return;
            const old=sel.value, owner=DB.state.persons.find(p=>p.id===u.ownerId), tenant=u.tenantId?DB.state.persons.find(p=>p.id===u.tenantId):null;
            sel.innerHTML=`<option value="owner">مالک — ${UI.esc(owner?.fullName||'تعریف‌نشده')}</option>${tenant?`<option value="tenant">مستأجر — ${UI.esc(tenant.fullName||'')}</option>`:''}`;
            sel.value=(old==='tenant'&&tenant)?'tenant':'owner';
            if(led) led.innerHTML=this._personTransferLedgerOptions(sel.value, uId==='mPtFromUnit'?'mPtFromLedger':'mPtToLedger');
          });
          this._updatePersonTransferBalance();
          this._updatePersonTransferDescription();
        },

        _personTransferLedgerOptions(party, elementId) {
          const options=party==='tenant'?[['charge','کارتکس مالی جاری'],['current','کارتکس تسهیم هزینه‌های جاری']]:[['capital','کارتکس مالی غیرجاری'],['capitalCost','کارتکس تسهیم هزینه‌های غیرجاری']];
          return options.map(([id,label],i)=>`<option value="${id}" ${i===0?'selected':''}>${label}</option>`).join('');
        },

        _refreshPersonTransferLedgers() {
          const party=document.getElementById('mPtFromParty')?.value||'owner', led=document.getElementById('mPtFromLedger');
          if(led)led.innerHTML=this._personTransferLedgerOptions(party,'mPtFromLedger');
          this._updatePersonTransferBalance(); this._updatePersonTransferDescription();
        },

        _refreshPersonTransferDestinationLedger() {
          const party=document.getElementById('mPtToParty')?.value||'owner', led=document.getElementById('mPtToLedger');
          if(led)led.innerHTML=this._personTransferLedgerOptions(party,'mPtToLedger');
          this._updatePersonTransferDescription();
        },

        _updatePersonTransferBalance() {
          const unitId=document.getElementById('mPtFromUnit')?.value, ledgerId=document.getElementById('mPtFromLedger')?.value;
          if(!unitId||!ledgerId)return;
          const {normalized}=this._personTransferLedger(unitId,ledgerId);
          const amount=Math.abs(normalized);
          const balance=document.getElementById('mPtBalance'); if(balance)balance.value=Num.format(amount);
          const amountInput=document.getElementById('mPtAmount');
          if(amountInput) amountInput.value=Num.format(amount);
          const kind=document.getElementById('mPtKind'); if(kind)kind.value=normalized>=0?'debt':'claim';
          this._updatePersonTransferDescription();
        },

        _updatePersonTransferDescription() {
          const fU=DB.state.units.find(u=>u.id===document.getElementById('mPtFromUnit')?.value), tU=DB.state.units.find(u=>u.id===document.getElementById('mPtToUnit')?.value);
          const fl=document.getElementById('mPtFromLedger'), tl=document.getElementById('mPtToLedger');
          const names={charge:'کارتکس مالی جاری',current:'کارتکس تسهیم هزینه‌های جاری',capital:'کارتکس مالی غیرجاری',capitalCost:'کارتکس تسهیم هزینه‌های غیرجاری'};
          const fromRole=document.getElementById('mPtFromParty')?.value==='tenant'?'مستأجر':'مالک';
          const desc=document.getElementById('mPtDesc');
          if(desc)desc.value=`بابت انتقال ${document.getElementById('mPtKind')?.value==='claim'?'طلب':'بدهی'} ${fromRole} از حساب ${names[fl?.value]||'کارتکس'} به ${names[tl?.value]||'کارتکس'} واحد ${fU?.unitNumber||''} به واحد ${tU?.unitNumber||''}`;
        },

        personTransferDetail(id) {
          const t=DB.state.personTransfers.find(x=>x.id===id); if(!t)return;
          const unitLabel=(uid,role,name)=>{const u=DB.state.units.find(x=>x.id===uid);return `${role==='tenant'?'مستأجر':'مالک'} ${name||'-'}، واحد ${u?.unitNumber||'-'}`;};
          UI.openModal('مشاهده سند انتقال مانده',`<div class="form-grid"><div><strong>شماره سند:</strong> ${UI.esc(t.recordCode||'-')}</div><div><strong>تاریخ:</strong> ${Num.formatText(t.date)}</div><div><strong>نوع:</strong> ${t.transferKind==='claim'?'انتقال طلب':'انتقال بدهی'}</div><div><strong>مبلغ:</strong> ${Num.money(t.amount)}</div><div><strong>کارتکس مبدأ:</strong> ${UI.esc(({charge:"مالی جاری",current:"تسهیم هزینه جاری",capital:"مالی غیرجاری",capitalCost:"تسهیم هزینه غیرجاری"})[t.fromLedgerId]||"-")}</div><div><strong>کارتکس مقصد:</strong> ${UI.esc(({charge:"مالی جاری",current:"تسهیم هزینه جاری",capital:"مالی غیرجاری",capitalCost:"تسهیم هزینه غیرجاری"})[t.toLedgerId]||"-")}</div><div><strong>از:</strong> ${UI.esc(unitLabel(t.fromUnitId,t.fromPartyType,t.fromPersonName))}</div><div><strong>به:</strong> ${UI.esc(unitLabel(t.toUnitId,t.toPartyType,t.toPersonName))}</div><div style="grid-column:1/-1"><strong>شرح:</strong> ${UI.esc(t.desc||'-')}</div><div style="grid-column:1/-1"><strong>ضمائم:</strong> ${Attachments.renderList(t.attachments||[])}</div></div>`,`<button class="btn btn-danger" onclick="UI.closeModal();Actions.confirmDeleteRecord('personTransfers','${id}')">حذف سند</button><button class="btn btn-outline" onclick="UI.closeModal()">بستن</button>`);
        },

        transferForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const t = id ? DB.state.transfers.find(x => x.id === id) : null;
          const accounts = DB.forBuilding('accounts').filter(a => a.active !== false);

          UI.openModal(t ? `ویرایش انتقال (${t.recordCode || ''})` : 'ثبت انتقال بین حساب‌ها', `
            <div class="form-grid">
              <div class="form-group">
                <label>حساب مبدأ (خروج وجه) *</label>
                <select id="mTrFrom" class="form-control">
                  ${accounts.map(a => `<option value="${a.id}" ${t?.fromAccountId === a.id ? 'selected' : ''}>${UI.esc(a.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>حساب مقصد (ورود وجه) *</label>
                <select id="mTrTo" class="form-control">
                  ${accounts.map(a => `<option value="${a.id}" ${t?.toAccountId === a.id ? 'selected' : ''}>${UI.esc(a.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>تاریخ انتقال *</label>
                ${Jalali.renderField('mTrDate', t?.date || Jalali.todayStr(), true)}
              </div>
              <div class="form-group">
                <label>مبلغ انتقال *</label>
                ${Num.renderMoneyInput('mTrAmt', t?.amount || 0, true)}
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>شرح انتقال</label>
                <input type="text" id="mTrDesc" class="form-control" value="${UI.esc(t?.desc || 'انتقال وجه بین حساب‌های ساختمان')}" />
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>پیوست ضمائم</label>
                <input type="file" id="mTrFiles" class="form-control" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" />
                ${t?.attachments?.length ? Attachments.renderList(t.attachments) : ''}
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveTransfer('${id || ''}')">ثبت انتقال</button>
          `);
        },

        taskForm(id = null) {
          const t = id ? DB.state.tasks.find(x => x.id === id) : null;
          UI.openModal(t ? 'ویرایش وظیفه مدیریتی' : 'افزودن وظیفه / یادآور جدید', `
            <div class="form-grid">
              <div class="form-group" style="grid-column:1 / -1;">
                <label>عنوان وظیفه *</label>
                <input type="text" id="mTskTitle" class="form-control" value="${UI.esc(t?.title || '')}" placeholder="مثال: بازدید ماهانه موتورخانه و آسانسور" />
              </div>
              <div class="form-group">
                <label>تاریخ سررسید *</label>
                ${Jalali.renderField('mTskDate', t?.dueDate || Jalali.todayStr(), true)}
              </div>
              <div class="form-group">
                <label>اولویت</label>
                <select id="mTskPrio" class="form-control">
                  <option value="عادی" ${t?.priority === 'عادی' ? 'selected' : ''}>عادی</option>
                  <option value="مهم" ${t?.priority === 'مهم' ? 'selected' : ''}>مهم</option>
                  <option value="فوری" ${t?.priority === 'فوری' ? 'selected' : ''}>فوری</option>
                </select>
              </div>
              ${t ? `<div class="form-group">
                <label>وضعیت پیگیری</label>
                <select id="mTskStatus" class="form-control">
                  <option value="در انتظار" ${!['انجام‌شده','انجام شده'].includes((t.status || '').replace(/‌/g, ' ')) ? 'selected' : ''}>در انتظار</option>
                  <option value="انجام شده" ${['انجام‌شده','انجام شده'].includes((t.status || '').replace(/‌/g, ' ')) ? 'selected' : ''}>انجام شده</option>
                </select>
              </div>` : ''}
              <div class="form-group" style="grid-column:1 / -1;">
                <label>توضیحات</label>
                <input type="text" id="mTskDesc" class="form-control" value="${UI.esc(t?.desc || '')}" />
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveTask('${id || ''}')">ذخیره وظیفه</button>
          `);
        },

        repairForm(id = null) {
          const b = DB.activeBuilding();
          if (!b) return;
          const r = id ? DB.state.repairs.find(x => x.id === id) : null;
          const units = DB.forBuilding('units');

          UI.openModal(r ? 'ویرایش درخواست تعمیرات' : 'ثبت درخواست تعمیرات جدید', `
            <div class="form-grid">
              <div class="form-group">
                <label>محل خرابی</label>
                <select id="mRepUnit" class="form-control">
                  <option value="">مشاعات ساختمان</option>
                  ${units.map(u => `<option value="${u.id}" ${r?.unitId === u.id ? 'selected' : ''}>واحد ${Num.formatText(u.unitNumber)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>تاریخ گزارش *</label>
                ${Jalali.renderField('mRepDate', r?.date || Jalali.todayStr(), true)}
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>عنوان / شرح خرابی *</label>
                <input type="text" id="mRepTitle" class="form-control" value="${UI.esc(r?.title || '')}" placeholder="مثال: نشتی لوله آب در پارکینگ طبقه منفی یک" />
              </div>
              <div class="form-group">
                <label>اولویت</label>
                <select id="mRepPrio" class="form-control">
                  <option value="متوسط" ${r?.priority === 'متوسط' ? 'selected' : ''}>متوسط</option>
                  <option value="فوری" ${r?.priority === 'فوری' ? 'selected' : ''}>فوری</option>
                  <option value="عادی" ${r?.priority === 'عادی' ? 'selected' : ''}>عادی</option>
                </select>
              </div>
              <div class="form-group">
                <label>وضعیت پیگیری</label>
                <select id="mRepStatus" class="form-control">
                  <option value="در انتظار" ${!['انجام‌شده','انجام شده'].includes((r?.status || '').replace(/‌/g, ' ')) ? 'selected' : ''}>در انتظار</option>
                  <option value="انجام شده" ${['انجام‌شده','انجام شده'].includes((r?.status || '').replace(/‌/g, ' ')) ? 'selected' : ''}>انجام شده</option>
                </select>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveRepair('${id || ''}')">ذخیره درخواست</button>
          `);
        },

        noticeForm(id = null) {
          const n = id ? DB.state.notices.find(x => x.id === id) : null;
          UI.openModal(n ? 'ویرایش اطلاعیه رسمی' : 'صدور اطلاعیه رسمی ساختمان', `
            <div class="form-grid">
              <div class="form-group">
                <label>عنوان اطلاعیه *</label>
                <input type="text" id="mNotTitle" class="form-control" value="${UI.esc(n?.title || '')}" placeholder="مثال: اطلاعیه برگزاری مجمع عمومی سالانه" />
              </div>
              <div class="form-group">
                <label>تاریخ صدور *</label>
                ${Jalali.renderField('mNotDate', n?.date || Jalali.todayStr(), true)}
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>مخاطبان</label>
                <input type="text" id="mNotAud" class="form-control" value="${UI.esc(n?.audience || 'کلیه مالکین و ساکنان محترم')}" />
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>متن کامل اطلاعیه *</label>
                <textarea id="mNotBody" class="form-control" rows="6">${UI.esc(n?.body || '')}</textarea>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveNotice('${id || ''}')">ذخیره و پیش‌نمایش اطلاعیه</button>
          `);
        },

        noticePreview(id) {
          const n = DB.state.notices.find(x => x.id === id);
          if (!n) return;
          const b = DB.state.buildings.find(x => x.id === n.buildingId) || DB.activeBuilding();

          UI.openModal('پیش‌نمایش اطلاعیه رسمی ساختمان', `
            <div class="official-notice-sheet">
              ${UI.renderOfficialHeader(b, 'شماره اطلاعیه', n.recordCode || '-', n.date)}
              <div class="official-notice-title-banner">${UI.esc(n.title)}</div>
              <div style="font-size:12.5px;color:#4A5E78;margin-bottom:8px;"><strong>مخاطبان:</strong> ${UI.esc(n.audience || 'کلیه ساکنان محترم')}</div>
              <div class="official-notice-body">${UI.esc(n.body)}</div>
              <div class="official-notice-footer">
                <div>مهر و امضای هیئت مدیره</div>
                <div style="text-align:left;">
                  <div>با تشکر و احترام</div>
                  <strong>مدیریت ساختمان</strong>
                </div>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ اطلاعیه رسمی</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `);
        },

        documentForm() {
          UI.openModal('بارگذاری سند و مدرک ساختمان', `
            <div class="form-grid">
              <div class="form-group">
                <label>عنوان سند / مدرک *</label>
                <input type="text" id="mDocTitle" class="form-control" placeholder="مثال: بیمه‌نامه آتش‌سوزی ساختمان" />
              </div>
              <div class="form-group">
                <label>دسته‌بندی</label>
                <select id="mDocCat" class="form-control">
                  <option value="صورتجلسات مجمع">صورتجلسات مجمع</option>
                  <option value="بیمه‌نامه و مجوزها">بیمه‌نامه و مجوزها</option>
                  <option value="قراردادهای پیمانکاری">قراردادهای پیمانکاری</option>
                  <option value="سایر اسناد">سایر اسناد</option>
                </select>
              </div>
              <div class="form-group">
                <label>تاریخ سند *</label>
                ${Jalali.renderField('mDocDate', Jalali.todayStr(), true)}
              </div>
              <div class="form-group">
                <label>انتخاب فایل(ها) *</label>
                <input type="file" id="mDocFiles" class="form-control" multiple />
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveDocument()">ذخیره مدرک</button>
          `);
        },

        customRuleForm(id = null) {
          const r = id ? DB.state.buildingRules.find(x => x.id === id) : null;
          UI.openModal(r ? 'ویرایش مصوبه / تبصره داخلی' : 'افزودن مصوبه / تبصره داخلی ساختمان', `
            <div class="form-grid">
              <div class="form-group">
                <label>عنوان مصوبه / تبصره *</label>
                <input type="text" id="mRulTitle" class="form-control" value="${UI.esc(r?.title || '')}" placeholder="مثال: مقررات استفاده از پارکینگ مهمان" />
              </div>
              <div class="form-group">
                <label>تاریخ تصویب *</label>
                ${Jalali.renderField('mRulDate', r?.date || Jalali.todayStr(), true)}
              </div>
              <div class="form-group" style="grid-column:1 / -1;">
                <label>شرح قانون / مصوبه *</label>
                <textarea id="mRulBody" class="form-control" rows="4">${UI.esc(r?.body || '')}</textarea>
              </div>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.saveCustomRule('${id || ''}')">ذخیره مصوبه</button>
          `);
        },

        auditDetail(logId) {
          const lg = (DB.state.auditLogs || []).find(x => x.id === logId);
          if (!lg) return;
          const b = DB.state.buildings.find(x => x.id === lg.buildingId) || DB.activeBuilding();

          UI.openModal(`جزئیات کامل رکورد دفتر اصلاحات (${lg.recordCode})`, `
            ${UI.renderUnifiedPrintHeader(
              b,
              `گزارش سابقه ${lg.actionType} سند در دفتر اصلاحات`,
              [
                `نوع سند: <strong>${UI.esc(lg.docTypeLabel)}</strong>`,
                `کد سند: <strong>${UI.esc(lg.recordCode)}</strong>`,
                `تاریخ و ساعت اصلاح: <strong>${Num.formatText(lg.modDate)} — ${Num.formatText(lg.modTime)}</strong>`
              ]
            )}
            <div style="margin-top:12px;">
              <p style="margin-bottom:10px;"><strong>شرح عملیات:</strong> ${UI.esc(lg.desc)}</p>
              ${lg.changes && lg.changes.length > 0 ? `
                <h4 style="font-size:13.5px;margin-bottom:6px;">جدول تغییرات فیلدها (مقدار قبل و مقدار بعد):</h4>
                <div class="table-wrap" style="margin-bottom:12px;">
                  <table style="min-width:0;">
                    <thead>
                      <tr>
                        <th>عنوان فیلد / پارامتر</th>
                        <th>مقدار قبل از ویرایش</th>
                        <th>مقدار بعد از ویرایش</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${lg.changes.map(c => `
                        <tr>
                          <td><strong>${UI.esc(c.field)}</strong></td>
                          <td style="color:var(--danger);">${UI.esc(c.before)}</td>
                          <td style="color:var(--success);font-weight:700;">${UI.esc(c.after)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              ` : ''}
            </div>
          `, `
            <button type="button" class="btn btn-primary" onclick="UI.printCurrentModal()">🖨️ چاپ گزارش اصلاحات</button>
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
          `);
        }
      };

      /* ======================================================================
         ۱۱. عملیات و ذخیره‌سازی با ثبت دقیق در دفتر اصلاحات (Actions)
         ====================================================================== */
      const Actions = {
        selectBuilding(buildingId) {
          if (!buildingId) return;
          DB.state.settings.activeBuildingId = buildingId;
          DB.save();
          UI.renderCurrentPage();
          const b = DB.activeBuilding();
          if (b) UI.toast(`ساختمان فعال به «${b.name}» تغییر کرد.`);
        },

        toggleCurrencyQuick() {
          DB.state.settings.currency = DB.state.settings.currency === 'ریال' ? 'تومان' : 'ریال';
          DB.save();
          UI.renderCurrentPage();
          UI.toast(`واحد نمایش مبالغ به «${DB.state.settings.currency}» تغییر یافت.`);
        },

        toggleTheme() {
          const cur = document.documentElement.getAttribute('data-theme');
          DB.state.settings.theme = cur === 'dark' ? 'light' : 'dark';
          DB.save();
          UI.applyTheme();
        },

        saveGeneralSettings() {
          DB.state.settings.managerName = document.getElementById('setMgrName')?.value.trim() || 'مدیر ساختمان';
          DB.state.settings.managerPhone = Num.toLatin(document.getElementById('setMgrPhone')?.value.trim() || '');
          DB.state.settings.currency = document.getElementById('setCurrency')?.value || 'ریال';
          DB.state.settings.digitMode = document.getElementById('setDigitMode')?.value || 'fa';
          DB.state.settings.theme = document.getElementById('setTheme')?.value || 'light';
          DB.save();
          UI.applyTheme();
          UI.renderCurrentPage();
          UI.toast('تنظیمات عمومی و مالی ذخیره شد.');
        },

        diffFields(pairs) {
          const changes = [];
          pairs.forEach(([label, oldVal, newVal]) => {
            const o = String(oldVal ?? '-').trim();
            const n = String(newVal ?? '-').trim();
            if (o !== n) changes.push({ field: label, before: o, after: n });
          });
          return changes;
        },

        saveBuilding(id) {
          const name = document.getElementById('mBldName')?.value.trim();
          const type = document.getElementById('mBldType')?.value || 'مسکونی';
          const floors = Math.max(1, Math.round(Num.parseAmount(document.getElementById('mBldFloors')?.value || 1)));
          const totalUnits = Math.max(1, Math.round(Num.parseAmount(document.getElementById('mBldUnits')?.value || 1)));
          const startDate = Jalali.normalize(document.getElementById('mBldStart')?.value || '');
          const address = document.getElementById('mBldAddr')?.value.trim() || '';

          if (!name || !startDate) return UI.toast('نام ساختمان و تاریخ شروع دوره مالی الزامی است.', 'error');

          if (id) {
            const idx = DB.state.buildings.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.buildings[idx] };
            const changes = this.diffFields([
              ['نام ساختمان', prev.name, name],
              ['نوع کاربری', prev.type, type],
              ['تعداد طبقات', Num.format(prev.floors), Num.format(floors)],
              ['تعداد کل واحدها', Num.format(prev.totalUnits), Num.format(totalUnits)],
              ['تاریخ شروع دوره مالی', Num.formatText(prev.startDate), Num.formatText(startDate)],
              ['نشانی ساختمان', prev.address || '-', address || '-']
            ]);
            DB.state.buildings[idx] = { ...prev, name, type, floors, totalUnits, startDate, address };
            AuditEngine.log('ویرایش', 'buildings', DB.state.buildings[idx], `ویرایش اطلاعات ساختمان «${name}»`, changes);
          } else {
            const newB = {
              id: DB.uid('bld'),
              recordCode: AuditEngine.nextCode('buildings'),
              name, type, floors, totalUnits, startDate, address,
              active: true,
              archived: false,
              createdAt: Jalali.todayStr()
            };
            DB.state.buildings.push(newB);
            DB.state.settings.activeBuildingId = newB.id;
            DB.state.setupCompleted = true;
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('اطلاعات ساختمان ذخیره شد.');
        },

        toggleArchiveBuilding(id) {
          const b = DB.state.buildings.find(x => x.id === id);
          if (!b) return;
          const willInactive = !(b.archived || b.active === false);
          b.archived = willInactive;
          b.active = !willInactive;
          if (willInactive && DB.state.settings.activeBuildingId === id) {
            const nextAct = DB.state.buildings.find(x => !x.archived && x.active !== false);
            DB.state.settings.activeBuildingId = nextAct ? nextAct.id : '';
          } else if (!willInactive && !DB.state.settings.activeBuildingId) {
            DB.state.settings.activeBuildingId = id;
          }
          DB.save();
          UI.renderCurrentPage();
          UI.toast(willInactive ? 'ساختمان غیرفعال / آرشیو شد.' : 'ساختمان مجدداً فعال شد.');
        },

        deleteBuildingSafe(id) {
          const b = DB.state.buildings.find(x => x.id === id);
          if (!b) return;
          const hasData = ['units', 'charges', 'receipts', 'payments', 'expenses'].some(col =>
            (DB.state[col] || []).some(item => item.buildingId === id)
          );
          if (hasData) {
            UI.openModal('امکان حذف ساختمان دارای سابقه مالی وجود ندارد', `
              <p style="margin-bottom:12px;">ساختمان <strong>«${UI.esc(b.name)}»</strong> دارای واحد، شارژ یا اسناد مالی ثبت‌شده است و حذف فیزیکی آن به منظور جلوگیری از از بین رفتن تاریخچه مجاز نیست.</p>
              <p style="font-size:12.5px;color:var(--text-muted);">می‌توانید این ساختمان را از ستون عملیات <strong>«غیرفعال / آرشیو»</strong> کنید تا در لیست انتخاب سریع بالا نمایش داده نشود ولی سوابق آن محفوظ بماند.</p>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
              <button type="button" class="btn btn-primary" onclick="UI.closeModal(); Actions.toggleArchiveBuilding('${id}')">غیرفعال / آرشیو کردن ساختمان</button>
            `);
            return;
          }
          this.confirmDeleteRecord('buildings', id);
        },

        saveUnit(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const unitNumber = Num.toLatin(document.getElementById('mUnitNo')?.value.trim() || '');
          const floor = Math.round(Num.parseAmount(document.getElementById('mUnitFloor')?.value || 1));
          const area = Num.parseAmount(document.getElementById('mUnitArea')?.value || 0);
          const residentsCount = Math.max(0, Math.round(Num.parseAmount(document.getElementById('mUnitRes')?.value || 0)));
          const parkingCount = Math.max(0, Math.round(Num.parseAmount(document.getElementById('mUnitParking')?.value || 0))); 
          const ownerId = document.getElementById('mUnitOwner')?.value || '';
          const tenantId = document.getElementById('mUnitTenant')?.value || '';
          const openingAmount = Num.toBaseRial(document.getElementById('mUnitOpenAmt')?.value || 0);
          const openingType = document.getElementById('mUnitOpenType')?.value || '';

          if (!unitNumber || area <= 0) return UI.toast('شماره واحد و متراژ معتبر الزامی است.', 'error');

          // اعتبارسنجی وضعیت مانده افتتاحیه در واحدها (اصلاح شماره ۲۱)
          if (openingAmount > 0 && !openingType) {
            UI.openModal('تکمیل وضعیت مانده افتتاحیه', `
              <p style="font-size:13.5px;margin-bottom:8px;">مبلغ مانده افتتاحیه وارد شده است؛ لطفاً ابتدا <strong>«وضعیت مانده افتتاحیه»</strong> (بدهکار یا بستانکار) را انتخاب کنید.</p>
            `, `
              <button type="button" class="btn btn-teal" onclick="UI.handleModalBack()">متوجه شدم</button>
            `);
            return;
          }

          const dup = DB.forBuilding('units').find(u => u.unitNumber === unitNumber && u.id !== id);
          if (dup) return UI.toast('واحدی با این شماره در این ساختمان قبلاً ثبت شده است.', 'error');

          const formatOpenStatus = (amt, typ) => {
            if (!amt || amt <= 0) return 'بدون مانده افتتاحیه';
            return `${Num.money(amt)} (${typ === 'creditor' ? 'بستانکار' : 'بدهکار'})`;
          };

          if (id) {
            const idx = DB.state.units.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.units[idx] };
            const prevOwner = DB.state.persons.find(p => p.id === prev.ownerId)?.fullName || '-';
            const newOwner = DB.state.persons.find(p => p.id === ownerId)?.fullName || '-';
            const prevTenant = DB.state.persons.find(p => p.id === prev.tenantId)?.fullName || '-';
            const newTenant = DB.state.persons.find(p => p.id === tenantId)?.fullName || '-';

            const changes = this.diffFields([
              ['شماره واحد', Num.formatText(prev.unitNumber), Num.formatText(unitNumber)],
              ['طبقه', Num.format(prev.floor), Num.format(floor)],
              ['متراژ زیربنا', `${Num.format(prev.area)} متر`, `${Num.format(area)} متر`],
              ['تعداد ساکنان', Num.format(prev.residentsCount || 0), Num.format(residentsCount)],
              ['تعداد پارکینگ', Num.format(prev.parkingCount || 0), Num.format(parkingCount)],
              ['مالک واحد', prevOwner, newOwner],
              ['مستأجر واحد', prevTenant, newTenant],
              ['مانده افتتاحیه', formatOpenStatus(prev.openingAmount, prev.openingType), formatOpenStatus(openingAmount, openingType)]
            ]);
            DB.state.units[idx] = { ...prev, unitNumber, floor, area, residentsCount, parkingCount, ownerId, tenantId, openingAmount, openingType: openingAmount > 0 ? openingType : '' };
            AuditEngine.log('ویرایش', 'units', DB.state.units[idx], `ویرایش مشخصات واحد ${Num.formatText(unitNumber)}`, changes);
          } else {
            DB.state.units.push({
              id: DB.uid('unt'),
              recordCode: AuditEngine.nextCode('units'),
              buildingId: b.id,
              unitNumber, floor, area, residentsCount, parkingCount, ownerId, tenantId,
              openingAmount,
              openingType: openingAmount > 0 ? openingType : '',
              startDate: b.startDate || Jalali.todayStr(),
              active: true
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('اطلاعات واحد ذخیره شد.');
        },

        deleteUnitSafe(id) {
          const u = DB.state.units.find(x => x.id === id);
          if (!u) return;
          const used = ['charges', 'receipts', 'discounts'].some(col =>
            (DB.state[col] || []).some(item => item.unitId === id)
          );
          if (used) {
            UI.openModal('محدودیت حذف واحد دارای گردش مالی', `
              <p style="margin-bottom:12px;">واحد <strong>«${Num.formatText(u.unitNumber)}»</strong> دارای سابقه صدور شارژ، تخفیف یا دریافت وجه است و حذف فیزیکی آن به منظور حفظ یکپارچگی مالی مجاز نیست.</p>
              <p style="font-size:12.5px;color:var(--text-muted);">می‌توانید این واحد را <strong>«غیرفعال»</strong> کنید تا در صدور شارژهای آینده لحاظ نشود ولی کارتکس و اسناد گذشته آن دست‌نخورده باقی بماند.</p>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
              <button type="button" class="btn btn-primary" onclick="UI.closeModal(); Actions.toggleActiveStatus('units','${id}','واحد')">غیرفعال کردن واحد</button>
            `);
            return;
          }
          this.confirmDeleteRecord('units', id);
        },

        savePerson(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const fullName = document.getElementById('mPrsName')?.value.trim();
          const role = document.getElementById('mPrsRole')?.value || 'مالک';
          const unitId = document.getElementById('mPrsUnit')?.value || '';
          const mobile = Num.toLatin(document.getElementById('mPrsMobile')?.value.trim() || '');

          if (!fullName) return UI.toast('نام و نام خانوادگی الزامی است.', 'error');

          if (id) {
            const idx = DB.state.persons.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.persons[idx] };
            const prevUnit = DB.state.units.find(x => x.id === prev.unitId)?.unitNumber || '-';
            const newUnit = DB.state.units.find(x => x.id === unitId)?.unitNumber || '-';
            const changes = this.diffFields([
              ['نام و نام خانوادگی', prev.fullName, fullName],
              ['نقش', prev.role, role],
              ['واحد مرتبط', prevUnit, newUnit],
              ['شماره تماس', Num.formatText(prev.mobile || '-'), Num.formatText(mobile || '-')]
            ]);
            DB.state.persons[idx] = { ...prev, fullName, role, unitId, mobile };
            AuditEngine.log('ویرایش', 'persons', DB.state.persons[idx], `ویرایش اطلاعات ${role} «${fullName}»`, changes);
          } else {
            const newP = {
              id: DB.uid('prs'),
              recordCode: AuditEngine.nextCode('persons'),
              buildingId: b.id,
              fullName, role, unitId, mobile,
              active: true
            };
            DB.state.persons.push(newP);
            if (unitId) {
              const u = DB.state.units.find(x => x.id === unitId);
              if (u) {
                if (role === 'مالک' && !u.ownerId) u.ownerId = newP.id;
                if (role === 'مستأجر' && !u.tenantId) u.tenantId = newP.id;
              }
            }
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('اطلاعات شخص ذخیره شد.');
        },

        deletePersonSafe(id) {
          const p = DB.state.persons.find(x => x.id === id);
          if (!p) return;
          const linkedUnit = DB.state.units.find(u => u.ownerId === id || u.tenantId === id);
          if (linkedUnit) {
            UI.openModal('محدودیت حذف شخص متصل به واحد', `
              <p style="margin-bottom:12px;"><strong>«${UI.esc(p.fullName)}»</strong> به‌عنوان ${UI.esc(p.role)} به واحد <strong>${Num.formatText(linkedUnit.unitNumber)}</strong> متصل است.</p>
              <p style="font-size:12.5px;color:var(--text-muted);">می‌توانید این شخص را <strong>«غیرفعال»</strong> کنید تا سوابق قبلی او در واحد حفظ شود.</p>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
              <button type="button" class="btn btn-primary" onclick="UI.closeModal(); Actions.toggleActiveStatus('persons','${id}','شخص')">غیرفعال کردن</button>
            `);
            return;
          }
          this.confirmDeleteRecord('persons', id);
        },

        saveContractor(id) {
          const name = document.getElementById('mConName')?.value.trim();
          const activity = document.getElementById('mConAct')?.value.trim() || '';
          const mobile = Num.toLatin(document.getElementById('mConMobile')?.value.trim() || '');
          const cardNo = Num.toLatin(document.getElementById('mConCard')?.value.trim() || '');
          const openingAmount = Num.toBaseRial(document.getElementById('mConOpenAmt')?.value || 0);
          const openingType = document.getElementById('mConOpenType')?.value || '';

          if (!name) return UI.toast('نام پیمانکار / فروشنده الزامی است.', 'error');

          // اعتبارسنجی وضعیت مانده افتتاحیه در پیمانکاران و فروشندگان (اصلاح شماره ۲۱)
          if (openingAmount > 0 && !openingType) {
            UI.openModal('تکمیل وضعیت مانده افتتاحیه', `
              <p style="font-size:13.5px;margin-bottom:8px;">مبلغ مانده افتتاحیه وارد شده است؛ لطفاً ابتدا <strong>«وضعیت مانده افتتاحیه»</strong> (بستانکار یا بدهکار) را انتخاب کنید.</p>
            `, `
              <button type="button" class="btn btn-teal" onclick="UI.handleModalBack()">متوجه شدم</button>
            `);
            return;
          }

          const formatOpenStatus = (amt, typ) => {
            if (!amt || amt <= 0) return 'بدون مانده افتتاحیه';
            return `${Num.money(amt)} (${typ === 'creditor' ? 'بستانکار' : 'بدهکار'})`;
          };

          if (id) {
            const idx = DB.state.contractors.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.contractors[idx] };
            const changes = this.diffFields([
              ['نام پیمانکار / فروشنده', prev.name, name],
              ['نوع خدمات / فعالیت', prev.activity || '-', activity || '-'],
              ['شماره تماس', Num.formatText(prev.mobile || '-'), Num.formatText(mobile || '-')],
              ['شماره کارت / شبا', Num.formatText(prev.cardNo || '-'), Num.formatText(cardNo || '-')],
              ['مانده افتتاحیه', formatOpenStatus(prev.openingAmount, prev.openingType), formatOpenStatus(openingAmount, openingType)]
            ]);
            DB.state.contractors[idx] = { ...prev, name, activity, mobile, cardNo, openingAmount, openingType: openingAmount > 0 ? openingType : '' };
            AuditEngine.log('ویرایش', 'contractors', DB.state.contractors[idx], `ویرایش پیمانکار «${name}»`, changes);
          } else {
            DB.state.contractors.push({
              id: DB.uid('con'),
              recordCode: AuditEngine.nextCode('contractors'),
              name, activity, mobile, cardNo,
              openingAmount,
              openingType: openingAmount > 0 ? openingType : '',
              openingDate: DB.activeBuilding()?.startDate || Jalali.todayStr(),
              active: true
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('اطلاعات پیمانکار ذخیره شد.');
        },

        deleteContractorSafe(id) {
          const c = DB.state.contractors.find(x => x.id === id);
          if (!c) return;
          const used = ['expenses', 'payments'].some(col =>
            (DB.state[col] || []).some(item => item.contractorId === id)
          );
          if (used) {
            UI.openModal('محدودیت حذف پیمانکار دارای سابقه مالی', `
              <p style="margin-bottom:12px;">پیمانکار <strong>«${UI.esc(c.name)}»</strong> دارای فاکتور یا سند مالی ثبت‌شده است و حذف فیزیکی آن مجاز نیست.</p>
              <p style="font-size:12.5px;color:var(--text-muted);">می‌توانید این پیمانکار را «غیرفعال» کنید تا در ثبت فاکتورها و پرداخت‌های جدید انتخاب نشود ولی کارتکس و اسناد قبلی آن حفظ شود.</p>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
              <button type="button" class="btn btn-primary" onclick="UI.closeModal(); Actions.toggleActiveStatus('contractors','${id}','پیمانکار')">غیرفعال کردن پیمانکار</button>
            `);
            return;
          }
          this.confirmDeleteRecord('contractors', id);
        },

        saveAccount(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const type = document.getElementById('mAccType')?.value || 'bank';
          const name = document.getElementById('mAccName')?.value.trim();
          const bankName = document.getElementById('mAccBank')?.value.trim() || '';
          const accountNo = Num.toLatin(document.getElementById('mAccNo')?.value.trim() || '');
          const openingBalance = Num.toBaseRial(document.getElementById('mAccOpenBal')?.value || 0);
          const openingDate = Jalali.normalize(document.getElementById('mAccOpenDate')?.value || '') || Jalali.todayStr();

          if (!name) return UI.toast('عنوان حساب یا صندوق الزامی است.', 'error');

          if (id) {
            const idx = DB.state.accounts.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.accounts[idx] };
            const changes = this.diffFields([
              ['نوع حساب', prev.type === 'cash' ? 'صندوق نقدی' : 'حساب بانکی', type === 'cash' ? 'صندوق نقدی' : 'حساب بانکی'],
              ['عنوان حساب / صندوق', prev.name, name],
              ['نام بانک', prev.bankName || '-', bankName || '-'],
              ['شماره حساب / کارت', Num.formatText(prev.accountNo || '-'), Num.formatText(accountNo || '-')],
              ['موجودی اولیه (افتتاحیه)', Num.money(prev.openingBalance || 0), Num.money(openingBalance)],
              ['تاریخ افتتاحیه', Num.formatText(prev.openingDate || '-'), Num.formatText(openingDate)]
            ]);
            DB.state.accounts[idx] = { ...prev, type, name, bankName, accountNo, openingBalance, openingDate };
            AuditEngine.log('ویرایش', 'accounts', DB.state.accounts[idx], `ویرایش حساب «${name}»`, changes);
          } else {
            DB.state.accounts.push({
              id: DB.uid('acc'),
              recordCode: AuditEngine.nextCode('accounts'),
              buildingId: b.id,
              type, name, bankName, accountNo, openingBalance, openingDate,
              active: true
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('اطلاعات حساب ذخیره شد.');
        },

        deleteAccountSafe(id) {
          const a = DB.state.accounts.find(x => x.id === id);
          if (!a) return;
          const used = ['receipts', 'payments', 'transfers'].some(col =>
            (DB.state[col] || []).some(item => item.accountId === id || item.fromAccountId === id || item.toAccountId === id)
          );
          if (used) {
            UI.openModal('محدودیت حذف حساب دارای گردش مالی', `
              <p style="margin-bottom:12px;">حساب <strong>«${UI.esc(a.name)}»</strong> دارای سند دریافت، پرداخت یا انتقال است و حذف فیزیکی آن مجاز نیست.</p>
              <p style="font-size:12.5px;color:var(--text-muted);">می‌توانید این حساب را «غیرفعال» کنید تا در تراکنش‌های جدید انتخاب نشود ولی کارتکس و اسناد گذشته آن حفظ شود.</p>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
              <button type="button" class="btn btn-primary" onclick="UI.closeModal(); Actions.toggleActiveStatus('accounts','${id}','حساب')">غیرفعال کردن حساب</button>
            `);
            return;
          }
          this.confirmDeleteRecord('accounts', id);
        },

        toggleActiveStatus(collectionName, id, label) {
          const item = (DB.state[collectionName] || []).find(x => x.id === id);
          if (!item) return;
          const wasActive = item.active !== false;
          item.active = !wasActive;
          const title = item.name || item.fullName || (item.unitNumber ? `واحد ${Num.formatText(item.unitNumber)}` : item.recordCode || '');
          AuditEngine.log('ویرایش', collectionName, item, `${item.active ? 'فعال‌سازی' : 'غیرفعال‌سازی'} ${label} «${title}»`, [
            { field: 'وضعیت', before: wasActive ? 'فعال' : 'غیرفعال', after: item.active ? 'فعال' : 'غیرفعال' }
          ]);
          DB.save();
          UI.renderCurrentPage();
          UI.toast(`${label} ${item.active ? 'فعال' : 'غیرفعال'} شد.`);
        },

        confirmResetExpenseCoding() {
          const expenseCount = (DB.state.expenses || []).length;
          if (expenseCount > 0) {
            UI.openModal('امکان بازگشت گروهی به کدینگ استاندارد وجود ندارد', `
              <div style="line-height:1.9;">
                <p>در نرم‌افزار <strong>${Num.format(expenseCount)} سند هزینه / فاکتور</strong> ثبت شده است.</p>
                <p>به دلیل وجود سوابق مالی، حذف گروهی کدها و سرفصل‌ها می‌تواند ارتباط اسناد قبلی را مخدوش کند؛ بنابراین بازگشت یک‌جای کدینگ به حالت اولیه مجاز نیست.</p>
                <p>لطفاً کدها و سرفصل‌های موردنظر را به‌صورت موردی ویرایش کنید. سوابق هزینه‌ای قبلی محفوظ می‌مانند.</p>
              </div>
            `, `<button type="button" class="btn btn-teal" onclick="UI.closeModal()">متوجه شدم</button>`);
            return;
          }
          UI.openModal('تأیید بازگشت به کدینگ استاندارد مدیرا', `
            <div style="line-height:1.9;">
              <p style="font-weight:800;color:var(--danger);">هشدار: با انجام این عملیات، تمام گروه‌های هزینه و سرفصل‌های فعلی حذف و کدینگ استاندارد اولیه مدیرا جایگزین می‌شود.</p>
              <p>این عملیات فقط زمانی مجاز است که هیچ سند هزینه یا فاکتوری در نرم‌افزار ثبت نشده باشد.</p>
              <p>آیا از بازگردانی کامل کدینگ اطمینان دارید؟</p>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-danger" onclick="Actions.resetExpenseCodingToStandard()">بله، بازگردانی کدینگ استاندارد</button>
          `);
        },

        resetExpenseCodingToStandard() {
          if ((DB.state.expenses || []).length > 0) {
            UI.closeModal();
            return this.confirmResetExpenseCoding();
          }
          DB.state.expenseGroups = JSON.parse(JSON.stringify(OFFICIAL_CODING_GROUPS));
          DB.state.expenseHeads = JSON.parse(JSON.stringify(OFFICIAL_CODING_HEADS));
          DB.save();
          UI.closeModal();
          Pages._expenseCodingSelectedGroupId = null;
          Pages._expenseCodingSearchQuery = '';
          UI.renderCurrentPage();
          UI.toast('کدینگ استاندارد مدیرا با موفقیت بازیابی شد.');
        },

        importExpenseCodingBulk() {
          const groupText = document.getElementById('ecBulkGroups')?.value || '';
          const headText = document.getElementById('ecBulkHeads')?.value || '';
          const parse = value => String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => line.split('\t').map(cell => cell.trim()));
          const withoutHeader = (rows, tokens) => rows.filter((row, index) => !(index === 0 && row.some(cell => tokens.some(token => cell.includes(token)))));
          const groupRows = withoutHeader(parse(groupText), ['کد گروه','عنوان گروه']);
          const headRows = withoutHeader(parse(headText), ['کد سرفصل','عنوان سرفصل']);
          if (!groupRows.length && !headRows.length) return UI.toast('ابتدا اطلاعات گروه‌ها یا سرفصل‌ها را از اکسل در کادر مربوط جای‌گذاری کنید.', 'error');

          const existingGroupCodes = new Set((DB.state.expenseGroups || []).map(g => Num.toLatin(g.code).trim()));
          const existingHeadCodes = new Set((DB.state.expenseHeads || []).map(h => Num.toLatin(h.code).trim()));
          const groupCodeMap = new Map((DB.state.expenseGroups || []).map(g => [Num.toLatin(g.code).trim(), g]));
          const newGroups = [], newHeads = [], errors = [];
          const seenGroup = new Set(), seenHead = new Set();
          groupRows.forEach((row, i) => {
            const [rawCode, title, rawCategory] = row;
            const code = Num.toLatin(rawCode || '').trim(), cat = Num.toLatin(rawCategory || '').trim();
            if (!/^\d{3}$/.test(code)) errors.push(`گروه، ردیف ${i+1}: کد گروه باید سه‌رقمی باشد.`);
            if (!title) errors.push(`گروه، ردیف ${i+1}: عنوان گروه خالی است.`);
            if (!['1','2'].includes(cat)) errors.push(`گروه، ردیف ${i+1}: دسته‌بندی باید ۱ (جاری) یا ۲ (غیرجاری) باشد.`);
            if (existingGroupCodes.has(code) || seenGroup.has(code)) errors.push(`گروه، ردیف ${i+1}: کد ${code || '-'} تکراری است.`);
            if (/^\d{3}$/.test(code) && title && ['1','2'].includes(cat) && !existingGroupCodes.has(code) && !seenGroup.has(code)) {
              seenGroup.add(code);
              const g = { id: DB.uid('eg'), recordCode: '', code, title, categoryType: cat === '2' ? 'non_current' : 'current', active: true };
              newGroups.push(g); groupCodeMap.set(code, g);
            }
          });
          headRows.forEach((row, i) => {
            const [rawCode, rawGroupCode, title, rawMethod, rawResponsible] = row;
            const code = Num.toLatin(rawCode || '').trim(), groupCode = Num.toLatin(rawGroupCode || '').trim();
            const methodCode = Num.toLatin(rawMethod || '').trim(), responsibleCode = Num.toLatin(rawResponsible || '').trim();
            const grp = groupCodeMap.get(groupCode);
            if (!/^\d{3}-\d{3}$/.test(code)) errors.push(`سرفصل، ردیف ${i+1}: کد سرفصل باید به شکل ۱۰۰-۰۰۱ باشد.`);
            if (!/^\d{3}$/.test(groupCode) || !grp) errors.push(`سرفصل، ردیف ${i+1}: گروه ${groupCode || '-'} در کدینگ موجود نیست یا در همین فایل تعریف نشده است.`);
            if (/^\d{3}-\d{3}$/.test(code) && groupCode && !code.startsWith(groupCode + '-')) errors.push(`سرفصل، ردیف ${i+1}: سه رقم ابتدای کد سرفصل باید با کد گروه برابر باشد.`);
            if (!title) errors.push(`سرفصل، ردیف ${i+1}: عنوان سرفصل خالی است.`);
            if (!['1','2','3','4'].includes(methodCode)) errors.push(`سرفصل، ردیف ${i+1}: روش تسهیم باید عدد ۱ تا ۴ باشد.`);
            if (!['1','2'].includes(responsibleCode)) errors.push(`سرفصل، ردیف ${i+1}: مسئول پرداخت باید ۱ (مالک) یا ۲ (ساکن واحد) باشد.`);
            if (existingHeadCodes.has(code) || seenHead.has(code)) errors.push(`سرفصل، ردیف ${i+1}: کد ${code || '-'} تکراری است.`);
            if (/^\d{3}-\d{3}$/.test(code) && grp && title && ['1','2','3','4'].includes(methodCode) && ['1','2'].includes(responsibleCode) && !existingHeadCodes.has(code) && !seenHead.has(code) && code.startsWith(groupCode + '-')) {
              seenHead.add(code);
              const methods = { '1':'equal', '2':'area', '3':'residents', '4':'parking' };
              newHeads.push({ id: DB.uid('eh'), recordCode: '', groupId: grp.id, code, title, defaultAllocationMethod: methods[methodCode], defaultResponsibleType: responsibleCode === '1' ? 'owner' : 'resident', active: true });
            }
          });
          if (errors.length) {
            UI.openModal('بررسی اطلاعات کدینگ اکسل', `<p style="margin-bottom:8px;">اطلاعات ثبت نشد. لطفاً موارد زیر را اصلاح کنید:</p><div style="max-height:300px;overflow:auto;padding:10px;background:var(--bg-subtle);border-radius:8px;line-height:1.9;font-size:12px;">${errors.slice(0,40).map(e=>`<div>• ${UI.esc(e)}</div>`).join('')}${errors.length>40?`<div>و ${Num.format(errors.length-40)} خطای دیگر...</div>`:''}</div>`, `<button class="btn btn-teal" onclick="UI.closeModal()">بازگشت و اصلاح</button>`);
            return;
          }
          newGroups.forEach(g => { g.recordCode = AuditEngine.nextCode('expenseGroups'); AuditEngine.log('ایجاد', 'expenseGroups', g, `ورود گروه هزینه «${g.title}» از فایل اکسل`); });
          newHeads.forEach(h => { h.recordCode = AuditEngine.nextCode('expenseHeads'); AuditEngine.log('ایجاد', 'expenseHeads', h, `ورود سرفصل هزینه «${h.title}» از فایل اکسل`); });
          DB.state.expenseGroups.push(...newGroups);
          DB.state.expenseHeads.push(...newHeads);
          DB.save(); UI.closeModal(); Pages._expenseCodingSelectedGroupId = null; Pages._expenseCodingSearchQuery = '';
          UI.renderCurrentPage(); UI.toast(`${Num.format(newGroups.length)} گروه و ${Num.format(newHeads.length)} سرفصل با موفقیت وارد شد.`);
        },

        saveExpenseGroup(id) {
          const code = Num.toLatin(document.getElementById('mEgCode')?.value.trim() || '');
          const title = document.getElementById('mEgTitle')?.value.trim();
          const categoryType = document.getElementById('mEgCategory')?.value === 'non_current' ? 'non_current' : 'current';
          if (!code || !title) return UI.toast('کد سه‌رقمی و عنوان گروه الزامی است.', 'error');
          if (!/^\d{3}$/.test(code)) return UI.toast('کد گروه هزینه باید دقیقاً سه‌رقمی باشد (مثال: ۲۳۰).', 'error');

          const dup = DB.state.expenseGroups.find(g => Num.toLatin(g.code) === code && g.id !== id);
          if (dup) return UI.toast('گروهی با این کد قبلاً تعریف شده است.', 'error');

          if (id) {
            const idx = DB.state.expenseGroups.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.expenseGroups[idx] };
            const changes = this.diffFields([
              ['کد گروه هزینه', Num.formatText(prev.code), Num.formatText(code)],
              ['عنوان گروه هزینه', prev.title, title],
              ['دسته‌بندی', prev.categoryType === 'non_current' ? 'هزینه غیرجاری' : 'هزینه جاری', categoryType === 'non_current' ? 'هزینه غیرجاری' : 'هزینه جاری']
            ]);
            DB.state.expenseGroups[idx] = { ...prev, code, title, categoryType };
            AuditEngine.log('ویرایش', 'expenseGroups', DB.state.expenseGroups[idx], `ویرایش گروه هزینه «${title}»`, changes);
          } else {
            DB.state.expenseGroups.push({
              id: DB.uid('eg'),
              recordCode: AuditEngine.nextCode('expenseGroups'),
              code, title, categoryType, active: true
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('گروه هزینه ذخیره شد.');
        },

        toggleExpenseGroup(id) {
          const g = DB.state.expenseGroups.find(x => x.id === id);
          if (!g) return;
          const wasActive = g.active !== false;
          g.active = !wasActive;
          AuditEngine.log('ویرایش', 'expenseGroups', g, `${g.active ? 'فعال‌سازی' : 'غیرفعال‌سازی'} گروه هزینه «${g.title}»`, [
            { field: 'وضعیت', before: wasActive ? 'فعال' : 'غیرفعال', after: g.active ? 'فعال' : 'غیرفعال' }
          ]);
          if (wasActive && !g.active) {
            DB.state.expenseHeads.filter(h => h.groupId === id && h.active !== false).forEach(h => {
              h.active = false;
              h.disabledByGroupId = id;
              AuditEngine.log('ویرایش', 'expenseHeads', h, `غیرفعال‌سازی خودکار سرفصل هزینه «${h.title}» به‌دلیل غیرفعال‌شدن گروه «${g.title}»`, [
                { field: 'وضعیت', before: 'فعال', after: 'غیرفعال' }
              ]);
            });
          } else if (!wasActive && g.active) {
            DB.state.expenseHeads.filter(h => h.groupId === id && h.disabledByGroupId === id).forEach(h => {
              h.active = true;
              delete h.disabledByGroupId;
              AuditEngine.log('ویرایش', 'expenseHeads', h, `فعال‌سازی مجدد سرفصل هزینه «${h.title}» همراه با گروه «${g.title}»`, [
                { field: 'وضعیت', before: 'غیرفعال', after: 'فعال' }
              ]);
            });
          }
          DB.save();
          UI.renderCurrentPage();
        },

        deleteExpenseGroupSafe(id) {
          const g = DB.state.expenseGroups.find(x => x.id === id);
          if (!g) return;
          const usedInExpenses = DB.state.expenses.some(e => e.groupId === id);
          const hasSubHeads = DB.state.expenseHeads.some(h => h.groupId === id);
          if (usedInExpenses || hasSubHeads) {
            UI.openModal('محدودیت حذف گروه هزینه دارای سابقه یا سرفصل', `
              <p style="margin-bottom:12px;">گروه هزینه <strong>«${Num.formatText(g.code)} - ${UI.esc(g.title)}»</strong> دارای سرفصل زیرمجموعه یا سابقه هزینه ثبت‌شده است و حذف آن مجاز نیست.</p>
              <p style="font-size:12.5px;color:var(--text-muted);">می‌توانید این گروه را <strong>«غیرفعال»</strong> کنید تا در فرم‌های جدید انتخاب نشود ولی سوابق قبلی محفوظ بماند.</p>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
              <button type="button" class="btn btn-primary" onclick="UI.closeModal(); Actions.toggleExpenseGroup('${id}')">غیرفعال کردن گروه</button>
            `);
            return;
          }
          this.confirmDeleteRecord('expenseGroups', id);
        },

        saveExpenseHead(id) {
          const groupId = document.getElementById('mEhGroup')?.value || '';
          const code = Num.toLatin(document.getElementById('mEhCode')?.value.trim() || '');
          const title = document.getElementById('mEhTitle')?.value.trim();
          const defaultAllocationMethod = document.getElementById('mEhAllocationMethod')?.value || 'equal';
          const defaultResponsibleType = document.getElementById('mEhResponsible')?.value || 'resident';
          if (!groupId || !code || !title) return UI.toast('گروه، کد شش‌رقمی و عنوان سرفصل الزامی است.', 'error');

          const grp = DB.state.expenseGroups.find(g => g.id === groupId);
          const gCode = Num.toLatin(grp?.code || '');
          if (!/^\d{3}-\d{3}$/.test(code) || (gCode && !code.startsWith(`${gCode}-`))) {
            return UI.toast(`کد سرفصل باید در قالب شش‌رقمی گروه والد باشد (مثال: ${gCode || '100'}-004).`, 'error');
          }

          const normalizedCode = Num.toLatin(code).trim();
          const groupCode = Num.toLatin(DB.state.expenseGroups.find(g => g.id === groupId)?.code || '').trim();
          if (!/^\d{3}-\d{3}$/.test(normalizedCode) || normalizedCode.slice(0, 3) !== groupCode) {
            UI.toast('کد سرفصل باید به شکل XXX-XXX باشد و سه رقم اول آن دقیقاً کد گروه انتخاب‌شده باشد.', 'error');
            return;
          }
          const dup = DB.state.expenseHeads.find(h => Num.toLatin(h.code) === normalizedCode && h.id !== id);
          if (dup) return UI.toast('سرفصلی با این کد قبلاً تعریف شده است.', 'error');

          if (id) {
            const idx = DB.state.expenseHeads.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.expenseHeads[idx] };
            const prevGrp = DB.state.expenseGroups.find(g => g.id === prev.groupId)?.title || '-';
            const newGrp = grp?.title || '-';
            const changes = this.diffFields([
              ['گروه هزینه والد', prevGrp, newGrp],
              ['کد سرفصل هزینه', Num.formatText(prev.code), Num.formatText(code)],
              ['عنوان سرفصل هزینه', prev.title, title],
              ['روش تسهیم پیش‌فرض', prev.defaultAllocationMethod || 'equal', defaultAllocationMethod],
              ['مسئول پرداخت پیش‌فرض', prev.defaultResponsibleType || 'resident', defaultResponsibleType]
            ]);
            DB.state.expenseHeads[idx] = { ...prev, groupId, code, title, defaultAllocationMethod, defaultResponsibleType };
            AuditEngine.log('ویرایش', 'expenseHeads', DB.state.expenseHeads[idx], `ویرایش سرفصل هزینه «${title}»`, changes);
          } else {
            DB.state.expenseHeads.push({
              id: DB.uid('eh'),
              recordCode: AuditEngine.nextCode('expenseHeads'),
              groupId, code, title, defaultAllocationMethod, defaultResponsibleType, active: true
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('سرفصل هزینه ذخیره شد.');
        },

        toggleExpenseHead(id) {
          const h = DB.state.expenseHeads.find(x => x.id === id);
          if (!h) return;
          const wasActive = h.active !== false;
          h.active = !wasActive;
          AuditEngine.log('ویرایش', 'expenseHeads', h, `${h.active ? 'فعال‌سازی' : 'غیرفعال‌سازی'} سرفصل هزینه «${h.title}»`, [
            { field: 'وضعیت', before: wasActive ? 'فعال' : 'غیرفعال', after: h.active ? 'فعال' : 'غیرفعال' }
          ]);
          DB.save();
          UI.renderCurrentPage();
        },

        deleteExpenseHeadSafe(id) {
          const h = DB.state.expenseHeads.find(x => x.id === id);
          if (!h) return;
          const usedInExpenses = DB.state.expenses.some(e => e.headId === id);
          if (usedInExpenses) {
            UI.openModal('محدودیت حذف سرفصل دارای سابقه مالی', `
              <p style="margin-bottom:12px;">سرفصل <strong>«${Num.formatText(h.code)} - ${UI.esc(h.title)}»</strong> در اسناد و هزینه‌های مالی استفاده شده است و مطابق ضوابط حسابداری حذف آن مجاز نیست.</p>
              <p style="font-size:12.5px;color:var(--text-muted);">می‌توانید این سرفصل را <strong>«غیرفعال»</strong> کنید تا در ثبت هزینه‌های آینده نمایش داده نشود ولی اسناد قبلی آن حفظ شوند.</p>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">بستن</button>
              <button type="button" class="btn btn-primary" onclick="UI.closeModal(); Actions.toggleExpenseHead('${id}')">غیرفعال کردن سرفصل</button>
            `);
            return;
          }
          this.confirmDeleteRecord('expenseHeads', id);
        },

        calculateDistribution(units, method, totalRial) {
          if (!units || units.length === 0 || totalRial <= 0) return [];
          let weights = [];
          if (method === 'area') {
            weights = units.map(u => Math.max(1, Number(u.area || 1)));
          } else if (method === 'residents') {
            weights = units.map(u => Math.max(1, Number(u.residentsCount || 1)));
          } else if (method === 'parking') {
            weights = units.map(u => Math.max(0, Number(u.parkingCount || 0)));
          } else {
            weights = units.map(() => 1);
          }

          const totalWeight = weights.reduce((s, w) => s + w, 0);
          if (totalWeight <= 0) return [];
          let allocated = 0;
          const lastWeightedIndex = weights.reduce((last, weight, idx) => weight > 0 ? idx : last, -1);
          const result = units.map((u, idx) => {
            if (weights[idx] <= 0) return { unit: u, amount: 0 };
            if (idx === lastWeightedIndex) return { unit: u, amount: Math.max(0, totalRial - allocated) };
            const share = Math.floor((totalRial * weights[idx]) / totalWeight);
            allocated += share;
            return { unit: u, amount: share };
          });
          return result;
        },

        issueChargesBatch() {
          const b = DB.activeBuilding();
          if (!b) return;
          const title = document.getElementById('chgTitle')?.value.trim() || 'شارژ ماهانه ساختمان';
          const chargeNature = document.getElementById('chgType')?.value || 'current';
          const chargeType = chargeNature === 'non_current' ? 'شارژ غیرجاری/سرمایه‌ای' : 'شارژ جاری';
          const issueDate = Jalali.normalize(document.getElementById('chgIssueDate')?.value || '');
          const dueDate = Jalali.normalize(document.getElementById('chgDueDate')?.value || '');
          const method = document.getElementById('chgMethod')?.value || 'equal';
          const totalRial = Num.toBaseRial(document.getElementById('chgTotalAmt')?.value || 0);

          const activeUnits = DB.forBuilding('units').filter(u => u.active !== false);
          if (activeUnits.length === 0) return UI.toast('واحد فعالی برای صدور شارژ وجود ندارد.', 'error');
          if (!issueDate || totalRial <= 0) return UI.toast('تاریخ صدور و مبلغ کل معتبر الزامی است.', 'error');

          const dist = this.calculateDistribution(activeUnits, method, totalRial);
          if (!dist.length) return UI.toast('برای تسهیم بر اساس تعداد پارکینگ، تعداد پارکینگ واحدها را در بخش تعاریف ثبت کنید.', 'error');
          const chargeableDist = dist.filter(item => item.amount > 0);
          chargeableDist.forEach(item => {
            DB.state.charges.push({
              id: DB.uid('chg'),
              recordCode: AuditEngine.nextCode('charges'),
              buildingId: b.id,
              unitId: item.unit.id,
              title,
              chargeType,
              categoryType: chargeNature === 'non_current' ? 'non_current' : 'current',
              chargeNature,
              issueDate,
              dueDate: dueDate || issueDate,
              amount: item.amount,
              issuanceType: 'manual'
            });
          });

          DB.save();
          UI.renderCurrentPage();
          UI.toast(`شارژ دوره با موفقیت برای ${Num.format(chargeableDist.length)} واحد صادر شد.`);
        },

        saveChargeEdit(id) {
          const idx = DB.state.charges.findIndex(x => x.id === id);
          if (idx === -1) return;
          const prev = { ...DB.state.charges[idx] };
          const title = document.getElementById('mChgTitle')?.value.trim();
          const amount = Num.toBaseRial(document.getElementById('mChgAmt')?.value || 0);
          const issueDate = Jalali.normalize(document.getElementById('mChgIssue')?.value || '');
          const dueDate = Jalali.normalize(document.getElementById('mChgDue')?.value || '');

          if (!title || amount <= 0 || !issueDate) return UI.toast('اطلاعات شارژ معتبر نیست.', 'error');

          const changes = this.diffFields([
            ['عنوان شارژ', prev.title, title],
            ['مبلغ شارژ', Num.money(prev.amount), Num.money(amount)],
            ['تاریخ صدور', Num.formatText(prev.issueDate), Num.formatText(issueDate)],
            ['تاریخ سررسید', Num.formatText(prev.dueDate), Num.formatText(dueDate || issueDate)]
          ]);

          DB.state.charges[idx] = { ...prev, title, amount, issueDate, dueDate: dueDate || issueDate };
          AuditEngine.log('ویرایش', 'charges', DB.state.charges[idx], `ویرایش شارژ «${title}» (${prev.recordCode})`, changes);
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('تغییرات شارژ ذخیره شد.');
        },

        _syncAutoPatternTitle() {
          const type = document.getElementById('mPatChargeType')?.value || 'current';
          const title = document.getElementById('mPatTitle');
          if (title) title.value = type === 'non_current' ? 'شارژ غیرجاری/سرمایه‌ای ساختمان' : 'شارژ جاری ساختمان';
        },

        saveAutoPattern(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const title = document.getElementById('mPatTitle')?.value.trim();
          const chargeNature = document.getElementById('mPatChargeType')?.value || 'current';
          const frequency = document.getElementById('mPatFreq')?.value || 'ماهانه';
          const method = document.getElementById('mPatMethod')?.value || 'equal';
          const totalAmount = Num.toBaseRial(document.getElementById('mPatAmt')?.value || 0);
          const startDate = Jalali.normalize(document.getElementById('mPatStart')?.value || '');
          const graceDays = Math.max(0, Math.round(Num.parseAmount(document.getElementById('mPatGrace')?.value || 5)));

          if (!title || totalAmount <= 0 || !startDate) return UI.toast('تکمیل عنوان، مبلغ کل و تاریخ شروع الزامی است.', 'error');

          if (id) {
            const idx = DB.state.autoChargePatterns.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.autoChargePatterns[idx] };
            const changes = this.diffFields([
              ['عنوان الگوی شارژ', prev.title, title],
              ['تناوب صدور', prev.frequency, frequency],
              ['روش تقسیم شارژ', prev.method === 'area' ? 'متراژ' : (prev.method === 'residents' ? 'تعداد ساکنان' : prev.method === 'parking' ? 'تعداد پارکینگ' : 'مساوی'), method === 'area' ? 'متراژ' : (method === 'residents' ? 'تعداد ساکنان' : method === 'parking' ? 'تعداد پارکینگ' : 'مساوی')],
              ['مبلغ کل شارژ دوره', Num.money(prev.totalAmount), Num.money(totalAmount)],
              ['تاریخ شروع دوره', Num.formatText(prev.startDate), Num.formatText(startDate)],
              ['مهلت پرداخت (روز)', Num.format(prev.graceDays || 5), Num.format(graceDays)]
            ]);
            DB.state.autoChargePatterns[idx] = { ...prev, title, frequency, method, totalAmount, startDate, graceDays, chargeNature, categoryType: chargeNature === 'non_current' ? 'non_current' : 'current' };
            AuditEngine.log('ویرایش', 'autoChargePatterns', DB.state.autoChargePatterns[idx], `ویرایش الگوی شارژ «${title}»`, changes);
          } else {
            DB.state.autoChargePatterns.push({
              id: DB.uid('pat'),
              recordCode: AuditEngine.nextCode('autoChargePatterns'),
              buildingId: b.id,
              title, frequency, method, totalAmount, startDate, graceDays, chargeNature, categoryType: chargeNature === 'non_current' ? 'non_current' : 'current',
              active: true
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('الگوی صدور خودکار شارژ ذخیره شد.');
        },

        toggleAutoPattern(id) {
          const pt = DB.state.autoChargePatterns.find(x => x.id === id);
          if (!pt) return;
          const wasActive = pt.active !== false;
          pt.active = !wasActive;
          AuditEngine.log('ویرایش', 'autoChargePatterns', pt, `${pt.active ? 'فعال‌سازی' : 'توقف'} الگوی شارژ «${pt.title}»`, [
            { field: 'وضعیت الگو', before: wasActive ? 'فعال' : 'متوقف', after: pt.active ? 'فعال' : 'متوقف' }
          ]);
          DB.save();
          UI.renderCurrentPage();
        },

        // اصلاح شماره ۵، ۱۷ و ۱۸: بررسی سابقه صدور در دوره، تأیید صریح صدور مجدد، پیش‌نمایش و ثبت در سوابق
        initiateAutoPatternIssue(patternId) {
          const pt = DB.state.autoChargePatterns.find(x => x.id === patternId);
          if (!pt) return;
          const b = DB.state.buildings.find(x => x.id === pt.buildingId) || DB.activeBuilding();
          if (!b) return;

          const activeUnits = DB.forBuilding('units', b.id).filter(u => u.active !== false);
          if (activeUnits.length === 0) return UI.toast('واحد فعالی در ساختمان وجود ندارد.', 'error');

          const tp = Jalali.todayParts();
          const periodKey = `${tp.jy}-${String(tp.jm).padStart(2, '0')}`;
          const periodLabel = `${JALALI_MONTHS[tp.jm - 1]} ${Num.toDisplayDigits(tp.jy)}`;

          if (!Array.isArray(DB.state.autoChargeIssueLogs)) DB.state.autoChargeIssueLogs = [];
          const prevLogs = DB.state.autoChargeIssueLogs.filter(
            lg => lg.patternId === pt.id && lg.periodKey === periodKey && lg.status === 'موفق'
          );

          if (prevLogs.length > 0) {
            UI.openModal('هشدار تکرار صدور خودکار شارژ', `
              <p style="font-size:13.8px;line-height:1.85;margin-bottom:10px;">
                شارژ خودکار این دوره قبلاً صادر شده است. آیا مایل هستید با تأیید شما، شارژ این دوره مجدداً صادر شود؟
              </p>
              <div style="background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:8px;padding:9px 12px;font-size:12px;color:var(--text-secondary);">
                <div>• الگوی انتخاب‌شده: <strong>${UI.esc(pt.title)}</strong> (${UI.esc(pt.recordCode || '-')})</div>
                <div>• دوره جاری: <strong>${UI.esc(periodLabel)}</strong></div>
                <div>• تعداد دفعات صدور قبلی در این دوره: <strong>${Num.format(prevLogs.length)} نوبت</strong></div>
              </div>
            `, `
              <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
              <button type="button" class="btn btn-warning" onclick="UI.closeModal(); Actions.showAutoPatternPreview('${pt.id}', true, ${prevLogs.length + 1})">صدور مجدد</button>
            `);
            return;
          }

          this.showAutoPatternPreview(pt.id, false, 1);
        },

        showAutoPatternPreview(patternId, isReissue = false, attemptNumber = 1) {
          const pt = DB.state.autoChargePatterns.find(x => x.id === patternId);
          if (!pt) return;
          const b = DB.state.buildings.find(x => x.id === pt.buildingId) || DB.activeBuilding();
          if (!b) return;

          const activeUnits = DB.forBuilding('units', b.id).filter(u => u.active !== false);
          if (activeUnits.length === 0) return UI.toast('واحد فعالی در ساختمان وجود ندارد.', 'error');

          const tp = Jalali.todayParts();
          const today = Jalali.todayStr();
          const dueDate = Jalali.addDays(today, Number(pt.graceDays || 5));
          const periodLabel = `${JALALI_MONTHS[tp.jm - 1]} ${Num.toDisplayDigits(tp.jy)}`;
          const dist = this.calculateDistribution(activeUnits, pt.method, Number(pt.totalAmount));
          if (!dist.length) return UI.toast('برای صدور این الگو، ابتدا تعداد پارکینگ واحدها را در بخش تعاریف ثبت کنید.', 'error');
          const sumAlloc = dist.reduce((s, d) => s + d.amount, 0);

          const methodTitle = pt.method === 'area'
            ? 'بر اساس متراژ واحد'
            : (pt.method === 'residents' ? 'بر اساس تعداد ساکنان' : pt.method === 'parking' ? 'بر اساس تعداد پارکینگ' : 'مساوی بین واحدها');

          UI.openModal(`پیش‌نمایش صدور خودکار شارژ — ${pt.title}`, `
            <div style="background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:9px;padding:10px 14px;margin-bottom:12px;font-size:12.5px;">
              <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
                <span>الگوی شارژ: <strong>${UI.esc(pt.title)}</strong></span>
                <span>دوره صدور: <strong>${UI.esc(periodLabel)}</strong></span>
                <span>روش تسهیم: <strong>${methodTitle}</strong></span>
              </div>
              <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:6px;">
                <span>تاریخ صدور: <strong>${Num.formatText(today)}</strong></span>
                <span>تاریخ سررسید: <strong>${Num.formatText(dueDate)}</strong></span>
                <span>نوع عملیات: <strong>${isReissue ? `صدور مجدد (نوبت ${Num.format(attemptNumber)})` : 'صدور اولیه دوره'}</strong></span>
              </div>
            </div>

            <div class="table-wrap" style="max-height:310px;">
              <table style="min-width:0;">
                <thead>
                  <tr>
                    <th>ردیف</th>
                    <th>واحد</th>
                    <th>مالک</th>
                      <th>مستأجر</th>
                    <th>مبنای محاسبه</th>
                    <th>مبلغ سهم شارژ</th>
                  </tr>
                </thead>
                <tbody>
                  ${dist.map((item, idx) => {
                    const owner = DB.state.persons.find(p => p.id === item.unit.ownerId);
                    const tenant = DB.state.persons.find(p => p.id === item.unit.tenantId);
                    const basisTxt = pt.method === 'area'
                      ? `${Num.format(item.unit.area)} متر`
                      : (pt.method === 'residents' ? `${Num.format(item.unit.residentsCount || 1)} نفر` : pt.method === 'parking' ? `${Num.format(item.unit.parkingCount || 0)} پارکینگ` : 'مساوی');
                    return `
                      <tr>
                        <td>${Num.format(idx + 1)}</td>
                        <td><strong>واحد ${Num.formatText(item.unit.unitNumber)}</strong></td>
                        <td>${UI.esc(owner?.fullName || '-')}</td>
                        <td>${tenant ? UI.esc(tenant.fullName) : '<span style="color:var(--text-muted);">—</span>'}</td>
                        <td>${basisTxt}</td>
                        <td><strong>${Num.money(item.amount)}</strong></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="5">جمع کل شارژ قابل صدور (${Num.format(dist.length)} واحد)</td>
                    <td><strong>${Num.money(sumAlloc)}</strong></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="Actions.executeAutoPatternIssue('${pt.id}', ${isReissue}, ${attemptNumber})">تأیید و صدور نهایی شارژ</button>
          `, true);
        },

        executeAutoPatternIssue(patternId, isReissue = false, attemptNumber = 1) {
          const pt = DB.state.autoChargePatterns.find(x => x.id === patternId);
          if (!pt) return;
          const b = DB.state.buildings.find(x => x.id === pt.buildingId) || DB.activeBuilding();
          if (!b) return;

          const activeUnits = DB.forBuilding('units', b.id).filter(u => u.active !== false);
          if (activeUnits.length === 0) return UI.toast('واحد فعالی در ساختمان وجود ندارد.', 'error');

          const today = Jalali.todayStr();
          const nowTime = Jalali.nowTimeStr();
          const tp = Jalali.todayParts();
          const periodKey = `${tp.jy}-${String(tp.jm).padStart(2, '0')}`;
          const periodLabel = `${JALALI_MONTHS[tp.jm - 1]} ${Num.toDisplayDigits(tp.jy)}`;
          const dueDate = Jalali.addDays(today, Number(pt.graceDays || 5));

          const reissueSuffix = isReissue ? ` (صدور مجدد نوبت ${Num.format(attemptNumber)})` : '';
          const fullTitle = `${pt.title} - ${periodLabel}${reissueSuffix}`;

          const dist = this.calculateDistribution(activeUnits, pt.method, Number(pt.totalAmount));
          if (!dist.length) return UI.toast('برای صدور این الگو، ابتدا تعداد پارکینگ واحدها را در بخش تعاریف ثبت کنید.', 'error');
          const chargeableDist = dist.filter(item => item.amount > 0);
          chargeableDist.forEach(item => {
            DB.state.charges.push({
              id: DB.uid('chg'),
              recordCode: AuditEngine.nextCode('charges'),
              buildingId: b.id,
              unitId: item.unit.id,
              title: fullTitle,
              chargeType: pt.chargeNature === 'non_current' || pt.categoryType === 'non_current' ? 'شارژ غیرجاری/سرمایه‌ای' : 'شارژ جاری',
              categoryType: pt.chargeNature === 'non_current' || pt.categoryType === 'non_current' ? 'non_current' : 'current',
              chargeNature: pt.chargeNature || pt.categoryType || 'current',
              issueDate: today,
              dueDate,
              amount: item.amount,
              issuanceType: 'automatic'
            });
          });

          if (!Array.isArray(DB.state.autoChargeIssueLogs)) DB.state.autoChargeIssueLogs = [];
          DB.state.autoChargeIssueLogs.push({
            id: DB.uid('aclog'),
            buildingId: b.id,
            patternId: pt.id,
            patternCode: pt.recordCode || '-',
            patternTitle: pt.title,
            periodKey,
            periodLabel,
            issuedDate: today,
            issuedTime: nowTime,
            isReissue: Boolean(isReissue),
            attemptNumber,
            unitsCount: chargeableDist.length,
            totalAmount: Number(pt.totalAmount),
            status: 'موفق'
          });

          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast(`شارژ خودکار «${fullTitle}» با موفقیت برای ${Num.format(chargeableDist.length)} واحد صادر شد.`);
        },

        saveDiscount(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const unitId = document.getElementById('mDiscUnit')?.value || '';
          const chargeId = document.getElementById('mDiscCharge')?.value || '';
          const date = Jalali.normalize(document.getElementById('mDiscDate')?.value || '');
          const originalAmount = Num.toBaseRial(document.getElementById('mDiscOrigAmt')?.value || 0);
          let discountAmount = Num.toBaseRial(document.getElementById('mDiscAmt')?.value || 0);
          const reason = document.getElementById('mDiscReason')?.value.trim() || '';

          const selectedCharge = chargeId ? DB.state.charges.find(c => c.id === chargeId && c.buildingId === b.id && c.unitId === unitId) : null;
          if (!unitId || !date || originalAmount <= 0 || (!chargeId && !id) || (chargeId && !selectedCharge)) {
            return UI.toast('انتخاب واحد، شارژ صادرشده، تاریخ و مبلغ پایه معتبر الزامی است.', 'error');
          }
          if (selectedCharge && originalAmount !== Number(selectedCharge.amount || 0)) {
            return UI.toast('مبلغ پایه باید مطابق مبلغ شارژ صادرشده انتخاب‌شده باشد.', 'error');
          }
          if (discountAmount > originalAmount) discountAmount = originalAmount;
          const netAmount = Math.max(0, originalAmount - discountAmount);
          if (discountAmount <= 0 || netAmount >= originalAmount) {
            return UI.toast('شما تخفیفی ثبت نکرده‌اید؛ مبلغ نهایی پس از تخفیف باید کمتر از مبلغ پایه مشمول تخفیف باشد.', 'error');
          }
          const percent = Math.round(((discountAmount / originalAmount) * 100) * 100) / 100;

          if (id) {
            const idx = DB.state.discounts.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.discounts[idx] };
            const prevUnit = DB.state.units.find(x => x.id === prev.unitId)?.unitNumber || '-';
            const newUnit = DB.state.units.find(x => x.id === unitId)?.unitNumber || '-';
            const changes = this.diffFields([
              ['واحد مشمول', `واحد ${Num.formatText(prevUnit)}`, `واحد ${Num.formatText(newUnit)}`],
              ['تاریخ ثبت', Num.formatText(prev.date), Num.formatText(date)],
              ['مبلغ پایه مشمول تخفیف', Num.money(prev.originalAmount), Num.money(originalAmount)],
              ['درصد تخفیف', `${Num.format(prev.percent)}٪`, `${Num.format(percent)}٪`],
              ['مبلغ تخفیف', Num.money(prev.discountAmount), Num.money(discountAmount)],
              ['مبلغ نهایی پس از تخفیف', Num.money(prev.netAmount), Num.money(netAmount)],
              ['علت تخفیف', prev.reason || '-', reason || '-']
            ]);
            DB.state.discounts[idx] = { ...prev, unitId, chargeId, date, originalAmount, percent, discountAmount, netAmount, reason };
            AuditEngine.log('ویرایش', 'discounts', DB.state.discounts[idx], `ویرایش تخفیف (${prev.recordCode})`, changes);
          } else {
            DB.state.discounts.push({
              id: DB.uid('dsc'),
              recordCode: AuditEngine.nextCode('discounts'),
              buildingId: b.id,
              unitId, chargeId, date, originalAmount, percent, discountAmount, netAmount, reason
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('تخفیف / تعدیل ذخیره شد.');
        },

        async saveReceipt(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const payerType = document.getElementById('mRecPayerType')?.value || 'unit';
          const unitId = payerType === 'unit' ? (document.getElementById('mRecUnit')?.value || '') : '';
          const payerPartyType = payerType === 'unit' ? (document.getElementById('mRecParty')?.value || 'owner') : '';
          const payerUnit = DB.state.units.find(u=>u.id===unitId);
          const payerPersonId = payerPartyType === 'tenant' ? payerUnit?.tenantId : payerUnit?.ownerId;
          const groupSettlement = payerType==='unit' && Boolean(Modals._receiptGroupMode);
          const selectedChargeId = payerType === 'unit' ? (document.getElementById('mRecCharge')?.value || '') : '';
          const selectedGroupIds = groupSettlement ? Array.from(document.querySelectorAll('.m-rec-group-charge:checked')).map(x=>x.value) : [];
          const contractorId = payerType === 'contractor' ? (document.getElementById('mRecContractor')?.value || '') : '';
          const incomeTitle = payerType === 'misc' ? (document.getElementById('mRecMiscTitle')?.value || '') : '';
          const shortDesc = payerType !== 'unit' ? (document.getElementById('mRecShortDesc')?.value.trim() || '') : '';
          const date = Jalali.normalize(document.getElementById('mRecDate')?.value || '');
          const amount = Num.toBaseRial(document.getElementById('mRecAmt')?.value || 0);
          const accountId = document.getElementById('mRecAcc')?.value || '';
          const method = document.getElementById('mRecMethod')?.value || '';
          const refNo = Num.toLatin(document.getElementById('mRecRefNo')?.value.trim() || '');
          let desc = document.getElementById('mRecDesc')?.value.trim() || '';
          if (!date || amount <= 0 || !accountId) return UI.toast('تاریخ، مبلغ معتبر و انتخاب حساب مقصد الزامی است.', 'error');
          if (payerType === 'unit' && (!unitId || !payerPersonId)) return UI.toast('انتخاب واحد و پرداخت‌کننده واقعی معتبر الزامی است.', 'error');
          if (payerType === 'contractor' && !contractorId) return UI.toast('انتخاب پیمانکار پرداخت‌کننده الزامی است.', 'error');
          if (payerType === 'misc' && !incomeTitle) return UI.toast('انتخاب عنوان درآمد ساختمان الزامی است.', 'error');

          let chargeAllocations = [];
          if (payerType === 'unit') {
            const eligible=Modals._getReceiptEligibleCharges(unitId,payerPartyType,id||null);
            const chosen=groupSettlement ? eligible.filter(x=>selectedGroupIds.includes(x.c.id)) : (selectedChargeId ? eligible.filter(x=>x.c.id===selectedChargeId) : []);
            if(groupSettlement && !chosen.length) return UI.toast('حداقل یک شارژ را برای تسویه گروهی انتخاب کنید.','error');
            if(!groupSettlement && !selectedChargeId) return UI.toast('یک شارژ تسویه‌نشده را انتخاب کنید.','error');
            const totalOutstanding=chosen.reduce((sum,x)=>sum+x.balance,0);
            if(totalOutstanding<=0) return UI.toast('برای این پرداخت‌کننده شارژ تسویه‌نشده‌ای وجود ندارد.','error');
            if(amount>totalOutstanding) return UI.toast('مبلغ دریافتی نمی‌تواند از جمع مانده شارژهای انتخاب‌شده بیشتر باشد.','error');
            let left=amount;
            // تخصیص به ترتیب قدیمی‌ترین شارژ؛ مانده شارژهای بعدی بدون تغییر باقی می‌ماند.
            chosen.slice().sort((a,z)=>Jalali.compare(a.c.issueDate,z.c.issueDate)).forEach(x=>{
              if(left<=0)return;
              const applied=Math.min(left,x.balance);
              if(applied>0)chargeAllocations.push({chargeId:x.c.id,amount:applied});
              left-=applied;
            });
            if(groupSettlement){
              const codes=chosen.map(x=>x.c.recordCode||x.c.id).join('، ');
              desc=`${amount<totalOutstanding?'پرداخت قسمتی از تسویه گروهی شارژ':'بابت تسویه گروهی شارژ'} — اسناد ${codes}`;
            } else if(chargeAllocations.length===1){
              const x=chosen.find(x=>x.c.id===chargeAllocations[0].chargeId);
              if(x)desc=`${amount<x.balance?'پرداخت قسمتی از ':'تسویه '}${x.c.title||'شارژ ساختمان'} واحد ${Num.formatText(payerUnit.unitNumber)}`;
            } else if(chargeAllocations.length>1){
              desc=`${amount<totalOutstanding?'پرداخت قسمتی از ':''}تسویه شارژهای واحد ${Num.formatText(payerUnit.unitNumber)}`;
            }
          } else if(payerType==='contractor') {
            const c=DB.state.contractors.find(x=>x.id===contractorId);
            desc=[`استرداد وجه یا واریز از طرف ${c?.name||'پیمانکار'}`,shortDesc].filter(Boolean).join(' — ');
          } else {
            desc=[`بابت ${incomeTitle}`,shortDesc].filter(Boolean).join(' — ');
          }
          const newAtts = await Attachments.readFilesFromInput('mRecFiles');
          const receiptData={payerType,unitId,payerPartyType,payerPersonId,chargeAllocations,groupSelectedChargeIds:groupSettlement?selectedGroupIds:undefined,contractorId,incomeTitle,shortDesc,groupSettlement,receiptPurpose:groupSettlement?'group_charge':undefined,date,amount,accountId,method,refNo,desc};
          if (id) {
            const idx = DB.state.receipts.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.receipts[idx] };
            const prevAcc = DB.state.accounts.find(a => a.id === prev.accountId)?.name || '-';
            const newAcc = DB.state.accounts.find(a => a.id === accountId)?.name || '-';
            const changes = this.diffFields([
              ['تاریخ دریافت', Num.formatText(prev.date), Num.formatText(date)], ['مبلغ دریافتی', Num.money(prev.amount), Num.money(amount)],
              ['حساب / صندوق مقصد', prevAcc, newAcc], ['روش دریافت', prev.method || '-', method || '-'],
              ['شماره پیگیری', Num.formatText(prev.refNo || '-'), Num.formatText(refNo || '-')], ['شرح / بابت', prev.desc || '-', desc || '-']
            ]);
            DB.state.receipts[idx] = { ...prev, ...receiptData, attachments:[...(prev.attachments||[]),...newAtts] };
            AuditEngine.log('ویرایش', 'receipts', DB.state.receipts[idx], `ویرایش سند دریافت (${prev.recordCode})`, changes);
          } else {
            const code = AuditEngine.nextCode('receipts');
            DB.state.receipts.push({id:DB.uid('rec'),recordCode:code,voucherNo:code,buildingId:b.id,...receiptData,attachments:newAtts});
          }
          DB.save(); UI.closeModal(); UI.renderCurrentPage(); UI.toast('سند دریافت وجه ذخیره شد.');
        },

        async savePayment(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const payeeType = document.getElementById('mPayType')?.value || 'contractor';
          const contractorId = payeeType === 'contractor' ? (document.getElementById('mPayCon')?.value || '') : '';
          const unitId = payeeType === 'unit' ? (document.getElementById('mPayUnit')?.value || '') : '';
          const payeePartyType = payeeType === 'unit' ? (document.getElementById('mPayParty')?.value || 'owner_current') : '';
          const invoiceId = payeeType === 'contractor' ? (document.getElementById('mPayInvoice')?.value || '') : '';
          const date = Jalali.normalize(document.getElementById('mPayDate')?.value || '');
          const amount = Num.toBaseRial(document.getElementById('mPayAmt')?.value || 0);
          const accountId = document.getElementById('mPayAcc')?.value || '';
          const refNo = Num.toLatin(document.getElementById('mPayRefNo')?.value.trim() || '');
          const method = document.getElementById('mPayMethod')?.value || '';
          const desc = document.getElementById('mPayDesc')?.value.trim() || '';

          if (!date || amount <= 0 || !accountId) {
            return UI.toast('تاریخ، مبلغ معتبر و حساب مبدأ الزامی است.', 'error');
          }
          if (payeeType === 'contractor') {
            const invoice = invoiceId ? DB.state.expenses.find(e=>e.id===invoiceId && e.buildingId===b.id && e.contractorId===contractorId) : null;
            if (!contractorId || (!invoice && !id)) return UI.toast('انتخاب پیمانکار و یک فاکتور تسویه‌نشده الزامی است. برای چند فاکتور از تسویه گروهی استفاده کنید.','error');
            if (invoice) {
              const outstanding=Math.max(0,Number(invoice.amount||0)+Number(invoice.carriedIn||0)-Number(invoice.paidAmount||0)-Number(invoice.carriedOut||0));
              if(amount>outstanding) return UI.toast('مبلغ پرداختی نمی‌تواند از مانده فاکتور انتخاب‌شده بیشتر باشد.','error');
            }
          }
          const newAtts = await Attachments.readFilesFromInput('mPayFiles');

          if (id) {
            const idx = DB.state.payments.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.payments[idx] };
            const prevAcc = DB.state.accounts.find(a => a.id === prev.accountId)?.name || '-';
            const newAcc = DB.state.accounts.find(a => a.id === accountId)?.name || '-';
            const prevPayee = prev.payeeType === 'unit'
              ? `واحد ${Num.formatText(DB.state.units.find(u => u.id === prev.unitId)?.unitNumber || '-')}`
              : (DB.state.contractors.find(c => c.id === prev.contractorId)?.name || 'متفرقه');
            const newPayee = payeeType === 'unit'
              ? `واحد ${Num.formatText(DB.state.units.find(u => u.id === unitId)?.unitNumber || '-')}`
              : (DB.state.contractors.find(c => c.id === contractorId)?.name || 'متفرقه');

            const changes = this.diffFields([
              ['دریافت‌کننده وجه', prevPayee, newPayee],
              ['تاریخ پرداخت', Num.formatText(prev.date), Num.formatText(date)],
              ['مبلغ پرداختی', Num.money(prev.amount), Num.money(amount)],
              ['حساب / صندوق مبدأ', prevAcc, newAcc],
              ['شماره پیگیری / چک', Num.formatText(prev.refNo || '-'), Num.formatText(refNo || '-')],
              ['شرح پرداخت', prev.desc || '-', desc || '-']
            ]);
            const mergedAtts = [...(prev.attachments || []), ...newAtts];
            DB.state.payments[idx] = { ...prev, payeeType, contractorId, unitId, payeePartyType, payerPersonId: payeeType==='unit' ? (payeePartyType==='tenant'?DB.state.units.find(u=>u.id===unitId)?.tenantId:DB.state.units.find(u=>u.id===unitId)?.ownerId) : '', date, amount, accountId, method, refNo, desc, attachments: mergedAtts };
            AuditEngine.log('ویرایش', 'payments', DB.state.payments[idx], `ویرایش سند پرداخت (${prev.recordCode})`, changes);
          } else {
            const code = AuditEngine.nextCode('payments');
            const invoice = invoiceId ? DB.state.expenses.find(e=>e.id===invoiceId) : null;
            const invoiceBalance = invoice ? Math.max(0,Number(invoice.amount||0)+Number(invoice.carriedIn||0)-Number(invoice.paidAmount||0)-Number(invoice.carriedOut||0)) : 0;
            const finalDesc = invoice ? `${amount < invoiceBalance ? 'پرداخت قسمتی از' : 'تسویه'} فاکتور شماره ${invoice.invoiceNo||invoice.recordCode||'-'} (سند ${invoice.recordCode||'-'}) — ${invoice.title} به ${DB.state.contractors.find(c=>c.id===contractorId)?.name||'پیمانکار'}` : desc;
            const pay = {
              id: DB.uid('pay'), recordCode: code, voucherNo: code, buildingId: b.id,
              payeeType, contractorId, unitId, payeePartyType, payerPersonId: payeeType==='unit' ? (payeePartyType==='tenant'?DB.state.units.find(u=>u.id===unitId)?.tenantId:DB.state.units.find(u=>u.id===unitId)?.ownerId) : '',
              date, amount, accountId, method, refNo, desc: finalDesc, attachments: newAtts,
              ...(invoice ? {expenseId:invoice.id,expensePaymentType:'settlement'} : {})
            };
            DB.state.payments.push(pay);
            if(invoice){invoice.paidAmount=Number(invoice.paidAmount||0)+amount;invoice.lastPaymentDate=date;}
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('سند پرداخت وجه ذخیره شد.');
        },

        async saveExpense(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const groupId = document.getElementById('mExpGroup')?.value || '';
          const headId = document.getElementById('mExpHead')?.value || '';
          const title = document.getElementById('mExpTitle')?.value.trim();
          const contractorId = document.getElementById('mExpCon')?.value || '';
          const date = Jalali.normalize(document.getElementById('mExpDate')?.value || '');
          const amount = Num.toBaseRial(document.getElementById('mExpAmt')?.value || 0);
          const depositAmount = Num.toBaseRial(document.getElementById('mExpPaidAmt')?.value || 0);
          const previousExpense = id ? DB.state.expenses.find(x=>x.id===id) : null;
          const hasBulkSettlementHistory = id ? DB.state.payments.some(p=>(p.invoiceAllocations||[]).some(a=>a.expenseId===id)) : false;
          if (previousExpense && previousExpense.contractorId !== contractorId && hasBulkSettlementHistory) {
            return UI.toast('پیمانکار این فاکتور پس از تسویه گروهی قابل تغییر نیست؛ ابتدا سند تسویه گروهی را بررسی کنید.', 'error');
          }
          const previousSettlementTotal = id ? DB.state.payments.reduce((sum,p)=>sum + (p.expenseId===id && p.expensePaymentType==='settlement' ? Number(p.amount||0) : (p.invoiceAllocations||[]).filter(a=>a.expenseId===id).reduce((x,a)=>x+Number(a.amountApplied||0),0)),0) : 0;
          const legacyPaidAmount = previousExpense ? Math.max(0,Number(previousExpense.paidAmount||0)-Number(previousExpense.depositAmount||0)-previousSettlementTotal) : 0;
          const paidAmount = legacyPaidAmount + depositAmount + previousSettlementTotal;
          const accountId = document.getElementById('mExpAcc')?.value || '';
          const invoiceNo = Num.toLatin(document.getElementById('mExpInvNo')?.value.trim() || '');
          const desc = document.getElementById('mExpDesc')?.value.trim() || '';
          const allocationMethod = document.getElementById('mExpAllocMethod')?.value || 'equal';
          const requestedResponsible = document.getElementById('mExpResponsible')?.value || 'resident';
          const expenseGroup = DB.state.expenseGroups.find(g => g.id === groupId);
          const categoryType = expenseGroup?.categoryType === 'non_current' ? 'non_current' : 'current';
          const headDefinition = DB.state.expenseHeads.find(h => h.id === headId);
          const defaultResponsibleType = categoryType === 'non_current' ? 'owner' : (headDefinition?.defaultResponsibleType || 'resident');
          const responsibleType = categoryType === 'non_current' ? 'owner' : requestedResponsible;
          const defaultAllocationMethod = headDefinition?.defaultAllocationMethod || 'equal';
          const isOverride = allocationMethod !== defaultAllocationMethod || responsibleType !== defaultResponsibleType;
          const overrideNote = isOverride ? `
[یادداشت سیستمی: روش تسهیم یا مسئول پرداخت بنا به تصمیم مدیر از پیش‌فرض سرفصل تغییر کرد؛ روش پیش‌فرض: ${defaultAllocationMethod}، روش ثبت‌شده: ${allocationMethod}، مسئول پیش‌فرض: ${defaultResponsibleType}، مسئول ثبت‌شده: ${responsibleType}.]` : '';
          const finalDesc = `${desc}${overrideNote}`.trim();
          const buildingUnits = DB.forBuilding('units').filter(u => u.active !== false);
          const weights = buildingUnits.map(u => allocationMethod === 'area' ? Number(u.area || 0) : allocationMethod === 'residents' ? Number(u.residentsCount || 0) : allocationMethod === 'parking' ? Number(u.parkingCount || 0) : 1);
          const totalWeight = weights.reduce((sum, value) => sum + value, 0);
          if (totalWeight <= 0) return UI.toast(allocationMethod === 'parking' ? 'برای تسهیم بر اساس تعداد پارکینگ، ابتدا تعداد پارکینگ واحدها را در بخش تعاریف ثبت کنید.' : 'مبنای انتخاب‌شده برای تسهیم دارای مقدار قابل محاسبه نیست؛ اطلاعات واحدها را بررسی کنید.', 'error');
          let allocatedAmount = 0;
          const allocations = buildingUnits.map((unit, index) => {
            const lastWeightedIndex = weights.reduce((last, value, idx) => value > 0 ? idx : last, -1);
            const share = weights[index] <= 0 ? 0 : (index === lastWeightedIndex ? amount - allocatedAmount : Math.floor(amount * weights[index] / totalWeight));
            allocatedAmount += share;
            const actualResponsible = responsibleType === 'resident' ? (unit.tenantId ? 'tenant' : 'owner') : 'owner';
            return { unitId: unit.id, amount: share, responsibleType: actualResponsible };
          });

          if (!groupId || !headId || !title || !date || amount <= 0) {
            return UI.toast('گروه، سرفصل، عنوان هزینه، تاریخ و مبلغ معتبر الزامی است.', 'error');
          }
          if (depositAmount > 0 && !accountId) {
            return UI.toast('برای ثبت بیعانه، حتماً حساب بانکی یا صندوق پرداخت را انتخاب کنید.', 'error');
          }
          if (depositAmount > 0 && !contractorId) return UI.toast('برای ثبت بیعانه، ابتدا پیمانکار / فروشنده فاکتور را انتخاب کنید.', 'error');
          if (paidAmount > amount) return UI.toast('جمع بیعانه و پرداخت‌های قبلی نمی‌تواند از مبلغ کل فاکتور بیشتر باشد.', 'error');

          const newAtts = await Attachments.readFilesFromInput('mExpFiles');

          if (id) {
            const idx = DB.state.expenses.findIndex(x => x.id === id);
            if (idx === -1) return;
            const prev = { ...DB.state.expenses[idx] };
            const prevGrp = DB.state.expenseGroups.find(g => g.id === prev.groupId)?.title || '-';
            const newGrp = DB.state.expenseGroups.find(g => g.id === groupId)?.title || '-';
            const prevHead = DB.state.expenseHeads.find(h => h.id === prev.headId)?.title || '-';
            const newHead = DB.state.expenseHeads.find(h => h.id === headId)?.title || '-';
            const prevCon = DB.state.contractors.find(c => c.id === prev.contractorId)?.name || 'متفرقه';
            const newCon = DB.state.contractors.find(c => c.id === contractorId)?.name || 'متفرقه';

            const changes = this.diffFields([
              ['سرگروه هزینه', prevGrp, newGrp],
              ['سرفصل هزینه', prevHead, newHead],
              ['عنوان هزینه', prev.title, title],
              ['پیمانکار / فروشنده', prevCon, newCon],
              ['تاریخ فاکتور', Num.formatText(prev.date), Num.formatText(date)],
              ['مبلغ کل هزینه', Num.money(prev.amount), Num.money(amount)],
              ['مبلغ پرداخت‌شده', Num.money(prev.paidAmount || 0), Num.money(paidAmount)],
              ['شماره فاکتور فروشنده', Num.formatText(prev.invoiceNo || '-'), Num.formatText(invoiceNo || '-')],
              ['توضیحات تکمیلی', prev.desc || '-', finalDesc || '-']
            ]);
            const mergedAtts = [...(prev.attachments || []), ...newAtts];
            DB.state.expenses[idx] = { ...prev, groupId, headId, title, contractorId, date, amount, paidAmount, depositAmount, accountId, invoiceNo, desc: finalDesc, allocationMethod, responsibleType, categoryType, allocations, attachments: mergedAtts };
            AuditEngine.log('ویرایش', 'expenses', DB.state.expenses[idx], `ویرایش فاکتور/هزینه «${title}» (${prev.recordCode})`, changes);
          } else {
            const expCode = AuditEngine.nextCode('expenses');
            DB.state.expenses.push({
              id: DB.uid('exp'),
              recordCode: expCode,
              buildingId: b.id,
              groupId, headId, title, contractorId, date, amount, paidAmount, depositAmount, accountId, invoiceNo, desc: finalDesc, allocationMethod, responsibleType, categoryType, allocations,
              attachments: newAtts
            });

          }

          // ثبت/همگام‌سازی سند بیعانه با فاکتور؛ مبلغ بیعانه بدون حساب پرداخت معتبر نیست.
          const savedExpense = id ? DB.state.expenses.find(x => x.id === id) : DB.state.expenses[DB.state.expenses.length - 1];
          if (savedExpense) {
            DB.state.payments.filter(p=>p.expenseId===savedExpense.id && p.expensePaymentType==='settlement').forEach(p=>{p.contractorId=savedExpense.contractorId;});
            const linkedDeposit = DB.state.payments.find(p => p.expenseId === savedExpense.id && p.expensePaymentType === 'deposit');
            if (depositAmount > 0) {
              const depositCode = linkedDeposit?.recordCode || AuditEngine.nextCode('payments');
              const depositDoc = {
                id: linkedDeposit?.id || DB.uid('pay'), recordCode: depositCode, voucherNo: depositCode,
                buildingId: b.id, payeeType: 'contractor', contractorId, date, amount: depositAmount,
                accountId, refNo: invoiceNo, expenseId: savedExpense.id, expensePaymentType: 'deposit',
                desc: `بیعانه فاکتور ${savedExpense.recordCode}: ${title}`
              };
              if (linkedDeposit) Object.assign(linkedDeposit, depositDoc);
              else DB.state.payments.push(depositDoc);
            } else if (linkedDeposit) {
              DB.state.payments = DB.state.payments.filter(p => p.id !== linkedDeposit.id);
            }
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('هزینه / فاکتور ثبت شد.');
        },

        savePersonTransfer() {
          const b=DB.activeBuilding(); if(!b)return;
          const fromUnitId=document.getElementById('mPtFromUnit')?.value||'';
          const toUnitId=document.getElementById('mPtToUnit')?.value||'';
          const fromPartyType=document.getElementById('mPtFromParty')?.value||'owner';
          const toPartyType=document.getElementById('mPtToParty')?.value||'owner';
          const transferKind=document.getElementById('mPtKind')?.value||'debt';
          const date=Jalali.normalize(document.getElementById('mPtDate')?.value||'');
          const amount=Num.toBaseRial(document.getElementById('mPtAmount')?.value||0);
          const desc=document.getElementById('mPtDesc')?.value.trim()||'';
          const from=DB.state.units.find(u=>u.id===fromUnitId&&u.buildingId===b.id);
          const to=DB.state.units.find(u=>u.id===toUnitId&&u.buildingId===b.id);
          const fromPersonId=fromPartyType==='tenant'?from?.tenantId:from?.ownerId;
          const toPersonId=toPartyType==='tenant'?to?.tenantId:to?.ownerId;
          if(!from||!to||!fromPersonId||!toPersonId)return UI.toast('واحد و شخص مبدأ و مقصد باید معتبر و متعلق به همین ساختمان باشند.','error');
          if(fromPersonId===toPersonId)return UI.toast('شخص مبدأ و مقصد نمی‌توانند یکسان باشند.','error');
          if(!date||amount<=0||!desc)return UI.toast('تاریخ، مبلغ مثبت و شرح انتقال الزامی است.','error');
          if(fromUnitId!==toUnitId){
            const sourceBalance=FinanceEngine.getUnitLedger(fromUnitId).balance;
            if(transferKind==='debt' && (sourceBalance<=0 || amount>sourceBalance))return UI.toast('مبلغ انتقال بدهی از مانده بدهکار واحد مبدأ بیشتر است یا واحد مبدأ بدهکار نیست.','error');
            if(transferKind==='claim' && (sourceBalance>=0 || amount>Math.abs(sourceBalance)))return UI.toast('مبلغ انتقال طلب از مانده بستانکار واحد مبدأ بیشتر است یا واحد مبدأ بستانکار نیست.','error');
          }
          const id=DB.uid('ptr');
          const doc={id,recordCode:AuditEngine.nextCode('personTransfers'),buildingId:b.id,fromUnitId,toUnitId,fromPartyType,toPartyType,fromPersonId,toPersonId,
            fromPersonName:DB.state.persons.find(p=>p.id===fromPersonId)?.fullName||'',toPersonName:DB.state.persons.find(p=>p.id===toPersonId)?.fullName||'',transferKind,date,amount,desc};
          DB.state.personTransfers.push(doc);
          AuditEngine.log('ثبت','personTransfers',doc,`ثبت ${transferKind==='claim'?'انتقال طلب':'انتقال بدهی'} بین اشخاص`,[]);
          DB.save();UI.closeModal();UI.renderCurrentPage();UI.toast('سند انتقال بدهی / طلب ثبت شد.');
        },

        async savePersonTransfer() {
          const b=DB.activeBuilding(); if(!b)return;
          const fromUnitId=document.getElementById('mPtFromUnit')?.value||'', toUnitId=document.getElementById('mPtToUnit')?.value||'';
          const fromPartyType=document.getElementById('mPtFromParty')?.value||'owner', toPartyType=document.getElementById('mPtToParty')?.value||'owner';
          const fromLedgerId=document.getElementById('mPtFromLedger')?.value||'', toLedgerId=document.getElementById('mPtToLedger')?.value||'';
          const date=Jalali.normalize(document.getElementById('mPtDate')?.value||''), amount=Num.toBaseRial(document.getElementById('mPtAmount')?.value||0);
          const from=DB.state.units.find(u=>u.id===fromUnitId&&u.buildingId===b.id), to=DB.state.units.find(u=>u.id===toUnitId&&u.buildingId===b.id);
          const fromPersonId=fromPartyType==='tenant'?from?.tenantId:from?.ownerId, toPersonId=toPartyType==='tenant'?to?.tenantId:to?.ownerId;
          if(!from||!to||!fromPersonId||!toPersonId)return UI.toast('واحد و شخص مبدأ و مقصد باید معتبر و متعلق به همین ساختمان باشند.','error');
          if(fromPersonId===toPersonId)return UI.toast('شخص مبدأ و مقصد نمی‌توانند یکسان باشند.','error');
          const fromData=Modals._personTransferLedger(fromUnitId,fromLedgerId), toData=Modals._personTransferLedger(toUnitId,toLedgerId);
          const normalized=fromData.normalized, transferKind=normalized>=0?'debt':'claim', available=Math.abs(normalized);
          if(!date||amount<=0)return UI.toast('تاریخ و مبلغ مثبت الزامی است.','error');
          if(!fromLedgerId||!toLedgerId)return UI.toast('انتخاب کارتکس مبدأ و مقصد الزامی است.','error');
          if(available<=0)return UI.toast('کارتکس مبدأ مانده قابل انتقال ندارد.','error');
          if(amount>available)return UI.toast('مبلغ انتقال نمی‌تواند از مانده کارتکس مبدأ بیشتر باشد.','error');
          const newAtts=await Attachments.readFilesFromInput('mPtFiles');
          const fromNames={charge:'کارتکس مالی جاری',current:'کارتکس تسهیم هزینه‌های جاری',capital:'کارتکس مالی غیرجاری',capitalCost:'کارتکس تسهیم هزینه‌های غیرجاری'};
          const fromRole=fromPartyType==='tenant'?'مستأجر':'مالک';
          const desc=`بابت انتقال ${transferKind==='claim'?'طلب':'بدهی'} ${fromRole} از حساب ${fromNames[fromLedgerId]} به حساب ${fromNames[toLedgerId]} واحد ${from.unitNumber} به واحد ${to.unitNumber}`;
          const id=DB.uid('ptr'), doc={id,recordCode:AuditEngine.nextCode('personTransfers'),buildingId:b.id,fromUnitId,toUnitId,fromPartyType,toPartyType,fromPersonId,toPersonId,
            fromPersonName:DB.state.persons.find(p=>p.id===fromPersonId)?.fullName||'',toPersonName:DB.state.persons.find(p=>p.id===toPersonId)?.fullName||'',
            transferKind,date,amount,desc,fromLedgerId,toLedgerId,attachments:newAtts||[]};
          DB.state.personTransfers.push(doc);
          AuditEngine.log('ثبت','personTransfers',doc,`ثبت ${transferKind==='claim'?'انتقال طلب':'انتقال بدهی'} بین اشخاص`,[]);
          DB.save();UI.closeModal();UI.renderCurrentPage();UI.toast('سند انتقال بدهی / طلب ثبت شد.');
        },

        async saveBulkExpenseSettlement(id = '') {
          const b=DB.activeBuilding();if(!b)return;
          const existing=id?DB.state.payments.find(p=>p.id===id&&p.expensePaymentType==='bulk_settlement'):null;
          const contractorId=document.getElementById('mBulkCon')?.value||'';
          const date=Jalali.normalize(document.getElementById('mBulkDate')?.value||'');
          const amount=Num.toBaseRial(document.getElementById('mBulkAmount')?.value||0);
          const accountId=document.getElementById('mBulkAccount')?.value||'';
          const method=document.getElementById('mBulkMethod')?.value||'';
          const refNo=Num.toLatin(document.getElementById('mBulkRefNo')?.value.trim()||'');
          const newAtts=await Attachments.readFilesFromInput('mBulkFiles');
          const ids=[...document.querySelectorAll('#mBulkInvoices .mBulkInvoiceCheck:checked')].map(x=>x.value);
          if(existing){
            (existing.invoiceAllocations||[]).forEach(a=>{const e=DB.state.expenses.find(x=>x.id===a.expenseId);if(e)e.paidAmount=Math.max(0,Number(e.paidAmount||0)-Number(a.amountApplied||0));});
          }
          const selected=DB.state.expenses.filter(e=>ids.includes(e.id)&&e.buildingId===b.id&&e.contractorId===contractorId)
            .map(e=>({e,balance:Math.max(0,Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0))}))
            .filter(x=>x.balance>0).sort((a,z)=>Jalali.compare(a.e.date,z.e.date));
          const total=selected.reduce((sum,x)=>sum+x.balance,0);
          if(!contractorId||!selected.length||!date||amount<=0||!accountId){
            if(existing)(existing.invoiceAllocations||[]).forEach(a=>{const e=DB.state.expenses.find(x=>x.id===a.expenseId);if(e)e.paidAmount=Number(e.paidAmount||0)+Number(a.amountApplied||0);});
            return UI.toast('انتخاب پیمانکار، حداقل یک فاکتور، تاریخ، مبلغ و حساب پرداخت الزامی است.','error');
          }
          if(amount>total){
            if(existing)(existing.invoiceAllocations||[]).forEach(a=>{const e=DB.state.expenses.find(x=>x.id===a.expenseId);if(e)e.paidAmount=Number(e.paidAmount||0)+Number(a.amountApplied||0);});
            return UI.toast('مبلغ پرداختی نمی‌تواند از جمع مانده فاکتورهای انتخاب‌شده بیشتر باشد.','error');
          }
          let left=amount; const allocations=[];
          selected.forEach(x=>{if(left<=0)return;const applied=Math.min(left,x.balance);if(applied>0){allocations.push({expenseId:x.e.id,amountApplied:applied});x.e.paidAmount=Number(x.e.paidAmount||0)+applied;x.e.lastPaymentDate=date;left-=applied;}});
          const codes=selected.map(x=>`شماره ${x.e.invoiceNo||x.e.recordCode||'-'} (سند ${x.e.recordCode||'-'})`).join('، ');
          const contractor=DB.state.contractors.find(c=>c.id===contractorId);
          const desc=`${amount<total?'پرداخت قسمتی از ':''}تسویه گروهی فاکتورهای پیمانکار ${contractor?.name||''} — شماره فاکتورها: ${codes}`;
          if(existing){
            Object.assign(existing,{contractorId,date,amount,accountId,method,refNo,invoiceAllocations:allocations,desc,groupSettlement:true,attachments:[...(existing.attachments||[]),...newAtts]});
            AuditEngine.log('ویرایش','payments',existing,`ویرایش تسویه گروهی فاکتورهای پیمانکار ${contractor?.name||''}`,[]);
          }else{
            const code=AuditEngine.nextCode('payments');
            const pay={id:DB.uid('pay'),recordCode:code,voucherNo:code,buildingId:b.id,payeeType:'contractor',contractorId,date,amount,accountId,method,refNo,expensePaymentType:'bulk_settlement',groupSettlement:true,invoiceAllocations:allocations,desc,attachments:newAtts};
            DB.state.payments.push(pay);
            AuditEngine.log('ثبت','payments',pay,`تسویه گروهی فاکتورهای پیمانکار ${contractor?.name||''}`,[]);
          }
          this._bulkEditingPaymentId=null;
          DB.save();UI.closeModal();UI.renderCurrentPage();UI.toast('سند تسویه گروهی فاکتورها ثبت / اصلاح شد.');
        },

        deleteBulkExpenseSettlement(id) {
          const pay=DB.state.payments.find(p=>p.id===id&&p.expensePaymentType==='bulk_settlement');if(!pay)return;
          (pay.invoiceAllocations||[]).forEach(a=>{const e=DB.state.expenses.find(x=>x.id===a.expenseId);if(e)e.paidAmount=Math.max(0,Number(e.paidAmount||0)-Number(a.amountApplied||0));});
          DB.state.payments=DB.state.payments.filter(p=>p.id!==id);
          AuditEngine.log('حذف','payments',pay,`حذف تسویه گروهی فاکتورهای پیمانکار (${pay.recordCode||''})`,[]);
          DB.save();UI.closeModal();UI.renderCurrentPage();UI.toast('تسویه گروهی حذف شد؛ مانده فاکتورها و گردش حساب بانکی بازگردانی شد.');
        },

        saveExpenseSettlement(expenseId) {
          const e=DB.state.expenses.find(x=>x.id===expenseId); if(!e)return;
          const date=Jalali.normalize(document.getElementById('mExpSettleDate')?.value||'');
          const amount=Num.toBaseRial(document.getElementById('mExpSettleAmount')?.value||0);
          const accountId=document.getElementById('mExpSettleAccount')?.value||'';
          const desc=document.getElementById('mExpSettleDesc')?.value.trim()||'';
          const outstanding=Math.max(0,Number(e.amount||0)+Number(e.carriedIn||0)-Number(e.paidAmount||0)-Number(e.carriedOut||0));
          if(!date||amount<=0||!accountId)return UI.toast('تاریخ، مبلغ و محل پرداخت الزامی است.','error');
          if(amount>outstanding)return UI.toast('مبلغ پرداختی نمی‌تواند از مانده همین فاکتور بیشتر باشد؛ برای پرداخت تجمیعی از بخش پرداخت پیمانکار استفاده کنید.','error');
          const code=AuditEngine.nextCode('payments');
          const pay={id:DB.uid('pay'),recordCode:code,voucherNo:code,buildingId:e.buildingId,payeeType:'contractor',contractorId:e.contractorId,date,amount,accountId,refNo:e.invoiceNo||'',expenseId:e.id,expensePaymentType:'settlement',desc:desc||`پرداخت بابت فاکتور ${e.recordCode}`};
          DB.state.payments.push(pay); e.paidAmount=Number(e.paidAmount||0)+amount; e.lastPaymentDate=date;
          AuditEngine.log('ثبت','payments',pay,`پرداخت بابت فاکتور ${e.recordCode}`,[]);
          DB.save();UI.closeModal();UI.renderCurrentPage();UI.toast('پرداخت فاکتور ثبت شد و مانده پیمانکار به‌روزرسانی گردید.');
        },

        async saveTransfer(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const fromAccountId = document.getElementById('mTrFrom')?.value || '';
          const toAccountId = document.getElementById('mTrTo')?.value || '';
          const date = Jalali.normalize(document.getElementById('mTrDate')?.value || '');
          const amount = Num.toBaseRial(document.getElementById('mTrAmt')?.value || 0);
          const desc = document.getElementById('mTrDesc')?.value.trim() || '';
          const addedAttachments = await Attachments.readFilesFromInput('mTrFiles');

          if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) {
            return UI.toast('حساب مبدأ و مقصد باید متفاوت باشند.', 'error');
          }
          if (!date || amount <= 0) return UI.toast('تاریخ و مبلغ معتبر الزامی است.', 'error');

          const data = { buildingId: b.id, fromAccountId, toAccountId, date, amount, desc, attachments: [...(id ? (DB.state.transfers.find(x=>x.id===id)?.attachments||[]) : []), ...(addedAttachments||[])] };
          if (id) {
            const idx = DB.state.transfers.findIndex(x => x.id === id);
            if (idx !== -1) {
              const prev = { ...DB.state.transfers[idx] };
              const prevFrom = DB.state.accounts.find(a => a.id === prev.fromAccountId)?.name || '-';
              const newFrom = DB.state.accounts.find(a => a.id === fromAccountId)?.name || '-';
              const prevTo = DB.state.accounts.find(a => a.id === prev.toAccountId)?.name || '-';
              const newTo = DB.state.accounts.find(a => a.id === toAccountId)?.name || '-';
              const changes = this.diffFields([
                ['حساب مبدأ', prevFrom, newFrom],
                ['حساب مقصد', prevTo, newTo],
                ['تاریخ انتقال', Num.formatText(prev.date), Num.formatText(date)],
                ['مبلغ انتقال', Num.money(prev.amount), Num.money(amount)],
                ['شرح انتقال', prev.desc || '-', desc || '-']
              ]);
              DB.state.transfers[idx] = { ...prev, ...data };
              AuditEngine.log('ویرایش', 'transfers', DB.state.transfers[idx], `ویرایش سند انتقال (${prev.recordCode})`, changes);
            }
          } else {
            DB.state.transfers.push({
              id: DB.uid('tr'),
              recordCode: AuditEngine.nextCode('transfers'),
              ...data
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('انتقال بین حساب‌ها ثبت شد.');
        },

        saveTask(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const title = document.getElementById('mTskTitle')?.value.trim();
          const dueDate = Jalali.normalize(document.getElementById('mTskDate')?.value || '');
          const priority = document.getElementById('mTskPrio')?.value || 'عادی';
          const desc = document.getElementById('mTskDesc')?.value.trim() || '';
          const status = document.getElementById('mTskStatus')?.value || 'در انتظار';

          if (!title || !dueDate) return UI.toast('عنوان و تاریخ سررسید الزامی است.', 'error');

          if (id) {
            const idx = DB.state.tasks.findIndex(x => x.id === id);
            if (idx !== -1) {
              const prev = { ...DB.state.tasks[idx] };
              const changes = this.diffFields([
                ['عنوان وظیفه', prev.title, title],
                ['تاریخ سررسید', Num.formatText(prev.dueDate), Num.formatText(dueDate)],
                ['اولویت', prev.priority || 'عادی', priority],
                ['توضیحات', prev.desc || '-', desc || '-'],
                ['وضعیت پیگیری', (prev.status || 'در انتظار').replace(/‌/g, ' '), status]
              ]);
              DB.state.tasks[idx] = { ...prev, title, dueDate, priority, desc, status };
              AuditEngine.log('ویرایش', 'tasks', DB.state.tasks[idx], `ویرایش وظیفه «${title}»`, changes);
            }
          } else {
            DB.state.tasks.push({
              id: DB.uid('tsk'),
              recordCode: AuditEngine.nextCode('tasks'),
              buildingId: b.id,
              title, dueDate, priority, desc, status: 'در انتظار'
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('وظیفه مدیریتی ذخیره شد.');
        },

        toggleTaskDone(id) {
          const t = DB.state.tasks.find(x => x.id === id);
          if (!t) return;
          const prevStatus = (t.status || 'در انتظار').replace(/‌/g, ' ');
          t.status = prevStatus === 'انجام شده' ? 'در انتظار' : 'انجام شده';
          AuditEngine.log('ویرایش', 'tasks', t, `تغییر وضعیت وظیفه «${t.title}»`, [
            { field: 'وضعیت وظیفه', before: prevStatus, after: t.status }
          ]);
          DB.save();
          UI.renderCurrentPage();
        },

        saveRepair(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const unitId = document.getElementById('mRepUnit')?.value || '';
          const date = Jalali.normalize(document.getElementById('mRepDate')?.value || '');
          const title = document.getElementById('mRepTitle')?.value.trim();
          const priority = document.getElementById('mRepPrio')?.value || 'متوسط';
          const status = document.getElementById('mRepStatus')?.value || 'در انتظار';

          if (!title || !date) return UI.toast('شرح خرابی و تاریخ الزامی است.', 'error');

          const data = { buildingId: b.id, unitId, date, title, priority, status };
          if (id) {
            const idx = DB.state.repairs.findIndex(x => x.id === id);
            if (idx !== -1) {
              const prev = { ...DB.state.repairs[idx] };
              const prevLoc = prev.unitId ? `واحد ${Num.formatText(DB.state.units.find(u => u.id === prev.unitId)?.unitNumber || '-')}` : 'مشاعات';
              const newLoc = unitId ? `واحد ${Num.formatText(DB.state.units.find(u => u.id === unitId)?.unitNumber || '-')}` : 'مشاعات';
              const changes = this.diffFields([
                ['محل / واحد', prevLoc, newLoc],
                ['تاریخ گزارش', Num.formatText(prev.date), Num.formatText(date)],
                ['شرح خرابی', prev.title, title],
                ['اولویت', prev.priority || 'متوسط', priority],
                ['وضعیت پیگیری', prev.status || 'ثبت‌شده', status]
              ]);
              DB.state.repairs[idx] = { ...prev, ...data };
              AuditEngine.log('ویرایش', 'repairs', DB.state.repairs[idx], `ویرایش درخواست تعمیرات «${title}»`, changes);
            }
          } else {
            DB.state.repairs.push({
              id: DB.uid('rep'),
              recordCode: AuditEngine.nextCode('repairs'),
              ...data
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('درخواست تعمیرات ذخیره شد.');
        },

        saveNotice(id) {
          const b = DB.activeBuilding();
          if (!b) return;
          const title = document.getElementById('mNotTitle')?.value.trim();
          const date = Jalali.normalize(document.getElementById('mNotDate')?.value || '');
          const audience = document.getElementById('mNotAud')?.value.trim() || 'کلیه مالکین و ساکنان محترم';
          const body = document.getElementById('mNotBody')?.value.trim();

          if (!title || !date || !body) return UI.toast('عنوان، تاریخ و متن اطلاعیه الزامی است.', 'error');

          let targetId = id;
          if (id) {
            const idx = DB.state.notices.findIndex(x => x.id === id);
            if (idx !== -1) {
              const prev = { ...DB.state.notices[idx] };
              const changes = this.diffFields([
                ['عنوان اطلاعیه', prev.title, title],
                ['تاریخ صدور', Num.formatText(prev.date), Num.formatText(date)],
                ['مخاطبان', prev.audience || '-', audience],
                ['متن اطلاعیه', prev.body || '-', body]
              ]);
              DB.state.notices[idx] = { ...prev, title, date, audience, body };
              AuditEngine.log('ویرایش', 'notices', DB.state.notices[idx], `ویرایش اطلاعیه «${title}»`, changes);
            }
          } else {
            targetId = DB.uid('not');
            DB.state.notices.push({
              id: targetId,
              recordCode: AuditEngine.nextCode('notices'),
              buildingId: b.id,
              title, date, audience, body
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          Modals.noticePreview(targetId);
        },

        async saveDocument() {
          const b = DB.activeBuilding();
          if (!b) return;
          const title = document.getElementById('mDocTitle')?.value.trim();
          const category = document.getElementById('mDocCat')?.value || 'عمومی';
          const date = Jalali.normalize(document.getElementById('mDocDate')?.value || '');
          const attachments = await Attachments.readFilesFromInput('mDocFiles');

          if (!title || !date || attachments.length === 0) {
            return UI.toast('عنوان، تاریخ و انتخاب حداقل یک فایل پیوست الزامی است.', 'error');
          }

          DB.state.documents.push({
            id: DB.uid('doc'),
            recordCode: AuditEngine.nextCode('documents'),
            buildingId: b.id,
            title, category, date, attachments
          });
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('مدرک در بایگانی ساختمان ذخیره شد.');
        },

        saveCustomRule(id = '') {
          const b = DB.activeBuilding();
          if (!b) return;
          const title = document.getElementById('mRulTitle')?.value.trim();
          const date = Jalali.normalize(document.getElementById('mRulDate')?.value || '');
          const body = document.getElementById('mRulBody')?.value.trim();

          if (!title || !body) return UI.toast('عنوان و متن مصوبه الزامی است.', 'error');

          if (id) {
            const idx = DB.state.buildingRules.findIndex(x => x.id === id);
            if (idx !== -1) {
              const prev = { ...DB.state.buildingRules[idx] };
              const changes = this.diffFields([
                ['عنوان مصوبه', prev.title, title],
                ['تاریخ تصویب', Num.formatText(prev.date || '-'), Num.formatText(date || '-')],
                ['شرح مصوبه', prev.body || '-', body]
              ]);
              DB.state.buildingRules[idx] = { ...prev, title, date, body };
              AuditEngine.log('ویرایش', 'buildingRules', DB.state.buildingRules[idx], `ویرایش مصوبه داخلی «${title}»`, changes);
            }
          } else {
            DB.state.buildingRules.push({
              id: DB.uid('rul'),
              recordCode: AuditEngine.nextCode('buildingRules'),
              buildingId: b.id,
              title, date, body
            });
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('مصوبه داخلی ساختمان ثبت شد.');
        },

        confirmDeleteRecord(collectionName, id) {
          const item = (DB.state[collectionName] || []).find(x => x.id === id);
          if (!item) return;
          if (collectionName === 'payments' && (item.expenseId || item.expensePaymentType)) {
            UI.toast('این پرداخت به فاکتور متصل است و حذف مستقل آن مجاز نیست؛ ابتدا از صفحه فاکتور وضعیت آن را بررسی کنید.', 'warning');
            return;
          }
          if (collectionName === 'expenses') {
            const linked = DB.state.payments.some(p => p.expenseId === id || (p.invoiceAllocations || []).some(a => a.expenseId === id));
            if (linked) {
              UI.toast('این فاکتور دارای سابقه بیعانه، پرداخت یا تسویه متصل است و حذف مستقیم آن برای حفظ زنجیره حسابداری مجاز نیست.', 'warning');
              return;
            }
          }
          const label = item.title || item.name || item.fullName || item.desc || item.recordCode || 'این رکورد';

          UI.openModal('تأیید حذف رکورد', `
            <p style="font-size:13.8px;margin-bottom:8px;">آیا از حذف <strong>«${UI.esc(label)}»</strong> اطمینان دارید؟</p>
            <p style="font-size:12px;color:var(--danger);">این عملیات در «دفتر اصلاحات» ثبت خواهد شد و قابل پیگیری است.</p>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.handleModalBack()">انصراف</button>
            <button type="button" class="btn btn-danger" onclick="Actions.executeDeleteRecord('${collectionName}','${id}')">بله، حذف شود</button>
          `);
        },

        executeDeleteRecord(collectionName, id) {
          const arr = DB.state[collectionName] || [];
          const idx = arr.findIndex(x => x.id === id);
          if (idx === -1) return;
          const removed = arr[idx];
          const label = removed.title || removed.name || removed.fullName || removed.desc || removed.recordCode || '';
          AuditEngine.log('حذف', collectionName, removed, `حذف «${label}» (${removed.recordCode || ''})`);
          arr.splice(idx, 1);

          if (collectionName === 'buildings' && DB.state.settings.activeBuildingId === id) {
            DB.state.settings.activeBuildingId = DB.state.buildings[0]?.id || '';
          }
          DB.save();
          UI.closeModal();
          UI.renderCurrentPage();
          UI.toast('رکورد حذف شد و در دفتر اصلاحات ثبت گردید.');
        },

        exitApplication() {
          UI.openModal('خروج از نرم‌افزار مدیرا', `
            <p style="font-size:13.8px;line-height:1.9;margin-bottom:10px;">
              آیا مایل به خروج از نرم‌افزار مدیریت ساختمان مدیرا هستید؟
            </p>
            <p style="font-size:12.5px;color:var(--text-secondary);">
              توصیه می‌شود پیش از خروج، برای اطمینان بیشتر یک نسخه پشتیبان (Backup) از آخرین اطلاعات خود ذخیره نمایید.
            </p>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="BackupManager.createBackup(); Actions.performExitScreen();">تهیه پشتیبان و خروج</button>
            <button type="button" class="btn btn-danger" onclick="Actions.performExitScreen()">خروج بدون پشتیبان</button>
          `);
        },

        performExitScreen() {
          DB.save();
          UI.closeModal();
          try { window.close(); } catch (_) {}
          document.body.innerHTML = `
            <div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#142B4A;color:#FFFFFF;padding:24px;text-align:center;font-family:'Vazirmatn',Tahoma,sans-serif;">
              <img src="modira_assets/modira_logo.png" alt="مدیرا" style="max-height:70px;margin-bottom:18px;" onerror="this.style.display='none'" />
              <h1 style="font-size:22px;margin-bottom:10px;">تمام اطلاعات شما با موفقیت ذخیره شد</h1>
              <p style="color:rgba(255,255,255,0.82);max-width:460px;margin-bottom:22px;">
                شما با ایمنی کامل از محیط کاری نرم‌افزار مدیرا خارج شدید. اکنون می‌توانید پنجره مرورگر را ببندید یا دوباره وارد برنامه شوید.
              </p>
              <button type="button" onclick="location.reload()" style="padding:10px 22px;border-radius:10px;border:none;background:#21B8A8;color:#FFFFFF;font-weight:800;font-size:14px;cursor:pointer;">
                ورود مجدد به نرم‌افزار مدیرا
              </button>
            </div>
          `;
        }
      };

      /* ======================================================================
         ۱۲. مدیریت پشتیبان‌گیری و بازیابی (پوشه Backup + فایل JSON)
         ====================================================================== */
      const BackupManager = {
        listBackups() {
          try {
            const raw = localStorage.getItem(BACKUP_STORE_KEY);
            return raw ? JSON.parse(raw) : [];
          } catch (_) {
            return [];
          }
        },

        saveBackupList(arr) {
          try {
            localStorage.setItem(BACKUP_STORE_KEY, JSON.stringify(arr));
          } catch (_) {}
        },

        async createBackup() {
          const today = Jalali.todayStr().replace(/\//g, '-');
          const time = Jalali.nowTimeStr().replace(/:/g, '-');
          const fileName = `MODIRA_Backup_${today}_${time}.zip`;
          const payloadObj = { app: 'MODIRA_BUILDING_MANAGER', exportedAt: `${Jalali.todayStr()} ${Jalali.nowTimeStr()}`, state: DB.state };
          const jsonText = JSON.stringify(payloadObj, null, 2);
          const zipBlob = await this.makeZip('modira-backup.json', new TextEncoder().encode(jsonText));
          const arr = this.listBackups();
          arr.unshift({ id: DB.uid('bk'), fileName, date: Jalali.todayStr(), time: Jalali.nowTimeStr(), buildingsCount: DB.state.buildings.length, data: payloadObj });
          if (arr.length > 15) arr.length = 15;
          this.saveBackupList(arr);
          const url = URL.createObjectURL(zipBlob);
          const a = document.createElement('a'); a.href = url; a.download = fileName;
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
          if (UI.currentPage === 'set_backup') UI.renderCurrentPage();
          UI.toast(`فایل پشتیبان فشرده «${fileName}» ایجاد و دانلود شد.`);
        },

        async makeZip(name, bytes) {
          const enc = new TextEncoder(); const nameBytes = enc.encode(name);
          const crcTable = this._crcTable || (this._crcTable = Array.from({length:256}, (_,n)=>{let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);return c>>>0;}));
          let crc=0xFFFFFFFF; for(const b of bytes) crc=crcTable[(crc^b)&255]^(crc>>>8); crc=(crc^0xFFFFFFFF)>>>0;
          const u16=(v)=>[v&255,(v>>>8)&255], u32=(v)=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
          const local=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(bytes.length),...u32(bytes.length),...u16(nameBytes.length),...u16(0),...nameBytes,...bytes]);
          const central=new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(bytes.length),...u32(bytes.length),...u16(nameBytes.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(0),...nameBytes]);
          const end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(1),...u16(1),...u32(central.length),...u32(local.length),...u16(0)]);
          return new Blob([local,central,end],{type:'application/zip'});
        },

        async unzipJson(file) {
          const bytes=new Uint8Array(await file.arrayBuffer()); const dv=new DataView(bytes.buffer);
          let eocd=-1; for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65558);i--) if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}
          if(eocd<0) throw new Error('ZIP نامعتبر است');
          const count=dv.getUint16(eocd+10,true); let pos=dv.getUint32(eocd+16,true);
          for(let n=0;n<count;n++){
            if(dv.getUint32(pos,true)!==0x02014b50) throw new Error('ساختار ZIP نامعتبر است');
            const method=dv.getUint16(pos+10,true), csize=dv.getUint32(pos+20,true), nlen=dv.getUint16(pos+28,true), elen=dv.getUint16(pos+30,true), clen=dv.getUint16(pos+32,true), lo=dv.getUint32(pos+42,true);
            const name=new TextDecoder().decode(bytes.slice(pos+46,pos+46+nlen));
            if(name.toLowerCase().endsWith('.json')){
              const ln=dv.getUint16(lo+26,true), le=dv.getUint16(lo+28,true), off=lo+30+ln+le; let data=bytes.slice(off,off+csize);
              if(method===8){ if(typeof DecompressionStream==='undefined') throw new Error('مرورگر از بازکردن این ZIP پشتیبانی نمی‌کند'); const ds=new DecompressionStream('deflate-raw'); data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer()); }
              else if(method!==0) throw new Error('روش فشرده‌سازی ZIP پشتیبانی نمی‌شود');
              return JSON.parse(new TextDecoder('utf-8').decode(data));
            }
            pos+=46+nlen+elen+clen;
          }
          throw new Error('فایل JSON داخل ZIP پیدا نشد');
        },

        restoreFromFolder(bkId) {
          const bk = this.listBackups().find(x => x.id === bkId);
          if (!bk || !bk.data) return UI.toast('نسخه پشتیبان یافت نشد.', 'error');
          this.confirmAndApplyRestore(bk.data, bk.fileName);
        },

        async restoreFromInputFile() {
          const inp = document.getElementById('restoreJsonFile');
          if (!inp || !inp.files || inp.files.length === 0) return UI.toast('لطفاً ابتدا فایل ZIP پشتیبان را انتخاب کنید.', 'error');
          const file=inp.files[0];
          try { const parsed=await this.unzipJson(file); this.confirmAndApplyRestore(parsed,file.name); }
          catch (e) { UI.toast(e?.message || 'فایل ZIP انتخاب‌شده معتبر نیست.', 'error'); }
        },

        confirmAndApplyRestore(parsedObj, sourceName) {
          const targetState = parsedObj?.state ? parsedObj.state : parsedObj;
          if (!targetState || !Array.isArray(targetState.buildings)) {
            return UI.toast('فایل انتخاب‌شده مربوط به پشتیبان معتبر مدیرا نیست.', 'error');
          }

          UI.openModal('تأیید بازیابی اطلاعات از نسخه پشتیبان', `
            <p style="margin-bottom:10px;">آیا مطمئن هستید که می‌خواهید اطلاعات فعلی را با محتوای فایل <strong>«${UI.esc(sourceName)}»</strong> جایگزین کنید؟</p>
            <p style="font-size:12.5px;color:var(--danger);">تعداد ساختمان‌های موجود در فایل پشتیبان: <strong>${Num.format(targetState.buildings.length)} ساختمان</strong></p>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="BackupManager.applyStateFromWindow()">تأیید و بازیابی کامل</button>
          `);

          this._pendingRestoreState = targetState;
        },

        applyStateFromWindow() {
          if (!this._pendingRestoreState) return;
          const base = defaultState();
          DB.state = {
            ...base,
            ...this._pendingRestoreState,
            settings: { ...base.settings, ...(this._pendingRestoreState.settings || {}) }
          };
          DB.migrateCodingSafely();
          AuditEngine.ensureAllRecordCodes();
          DB.save();
          this._pendingRestoreState = null;
          UI.closeModal();
          UI.applyTheme();
          UI.navigate('dashboard');
          UI.toast('اطلاعات با موفقیت از فایل پشتیبان بازیابی شد.');
        },

        deleteStoredBackup(bkId) {
          const arr = this.listBackups().filter(x => x.id !== bkId);
          this.saveBackupList(arr);
          UI.renderCurrentPage();
          UI.toast('نسخه پشتیبان از لیست حذف شد.');
        }
      };

      /* ======================================================================
         ۱۳. خروجی اکسل / CSV
         ====================================================================== */
      const ExportUtil = {
        exportCSV(fileNamePrefix, headers, tbodyEl) {
          if (!tbodyEl) return;
          const lines = [headers.join(',')];
          tbodyEl.querySelectorAll('tr').forEach(tr => {
            const cells = Array.from(tr.querySelectorAll('td')).slice(0, headers.length);
            if (cells.length === headers.length) {
              const rowTxt = cells.map(td => `"${Num.toLatin(td.innerText).replace(/"/g, '""').trim()}"`);
              lines.push(rowTxt.join(','));
            }
          });
          const csvContent = '\uFEFF' + lines.join('\r\n');
          const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${fileNamePrefix}_${Jalali.todayStr().replace(/\//g, '-')}.csv`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      };

      /* ======================================================================
         ۱۴. تولیدکننده داده‌های نمونه جامع (۲ ساختمان ۴ و ۶ واحدی با گردش مالی کامل)
         ====================================================================== */
      const SampleData = {
        confirmLoadSample() {
          UI.openModal('بارگذاری داده‌های نمونه جامع', `
            <p style="margin-bottom:8px;">با تأیید این گزینه، <strong>۲ ساختمان نمونه مستقل</strong> با دوره‌های مالی از <strong>فروردین تا آذر</strong> و انواع اسناد و تراکنش‌های واقعی (بدون حذف اطلاعات واقعی شما) به نرم‌افزار افزوده می‌شوند:</p>
            <ul style="padding-right:18px;font-size:12.5px;color:var(--text-secondary);line-height:1.9;">
              <li><strong>ساختمان اول:</strong> مجتمع مسکونی نگین (۴ واحدی)</li>
              <li><strong>ساختمان دوم:</strong> ساختمان اداری و تجاری پارس (۶ واحدی)</li>
            </ul>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-teal" onclick="SampleData.loadComprehensiveSample()">بارگذاری داده‌های نمونه</button>
          `);
        },

        confirmRemoveOnlySample() {
          const hasSample = DB.state.buildings.some(b => b.isSample === true);
          if (!hasSample) {
            return UI.toast('در حال حاضر هیچ داده نمونه‌ای در سیستم وجود ندارد.', 'info');
          }
          UI.openModal('حذف فقط داده‌های نمونه', `
            <p style="margin-bottom:8px;">آیا مطمئن هستید که می‌خواهید تمامی ساختمان‌ها و اسناد نمونه را حذف کنید؟</p>
            <p style="font-size:12.5px;color:var(--success);font-weight:700;">ساختمان‌ها و اطلاعات واقعی ثبت‌شده توسط شما کاملاً دست‌نخورده و محفوظ باقی خواهند ماند.</p>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-primary" onclick="SampleData.removeOnlySampleData()">حذف داده‌های نمونه</button>
          `);
        },

        removeOnlySampleData() {
          const sampleBldIds = new Set(DB.state.buildings.filter(b => b.isSample === true).map(b => b.id));
          if (sampleBldIds.size === 0) {
            UI.closeModal();
            return;
          }

          const collections = [
            'units', 'persons', 'accounts', 'charges', 'discounts', 'autoChargePatterns',
            'receipts', 'payments', 'expenses', 'transfers', 'tasks', 'repairs',
            'notices', 'documents', 'buildingRules', 'autoChargeIssueLogs', 'reserveTransactions', 'unitAccountTransfers'
          ];

          collections.forEach(col => {
            if (Array.isArray(DB.state[col])) {
              DB.state[col] = DB.state[col].filter(item => !item.isSample && !sampleBldIds.has(item.buildingId));
            }
          });

          DB.state.contractors = (DB.state.contractors || []).filter(c => !c.isSample);
          DB.state.buildings = (DB.state.buildings || []).filter(b => !b.isSample);
          DB.state.auditLogs = (DB.state.auditLogs || []).filter(lg => !lg.isSample && !sampleBldIds.has(lg.buildingId));

          if (sampleBldIds.has(DB.state.settings.activeBuildingId)) {
            DB.state.settings.activeBuildingId = DB.state.buildings[0]?.id || '';
          }

          DB.save();
          UI.closeModal();
          UI.navigate('dashboard');
          UI.toast('تمامی داده‌های نمونه با موفقیت حذف شدند و داده‌های واقعی شما محفوظ ماندند.');
        },

        confirmResetAll() {
          UI.openModal('هشدار پاک‌سازی کامل داده‌ها', `
            <p style="color:var(--danger);font-weight:700;margin-bottom:8px;">تمامی ساختمان‌ها، واحدها، اسناد مالی و سوابق فعلی از حافظه پاک خواهند شد.</p>
            <p style="font-size:12.5px;">در صورت نیاز ابتدا از بخش پشتیبان‌گیری یک فایل JSON ذخیره کنید.</p>
          `, `
            <button type="button" class="btn btn-outline" onclick="UI.closeModal()">انصراف</button>
            <button type="button" class="btn btn-danger" onclick="SampleData.resetToEmpty()">پاک‌سازی کامل</button>
          `);
        },

        resetToEmpty() {
          const preservedSettings = {
            currency: DB.state.settings.currency,
            digitMode: DB.state.settings.digitMode,
            theme: DB.state.settings.theme,
            managerName: DB.state.settings.managerName,
            managerPhone: DB.state.settings.managerPhone,
            activeBuildingId: ''
          };
          DB.state = defaultState();
          DB.state.settings = preservedSettings;
          DB.save();
          UI.closeModal();
          UI.navigate('dashboard');
          UI.toast('پایگاه داده به وضعیت خالی بازگردانی شد.');
        },

        loadComprehensiveSample() {
          // اگر قبلاً داده نمونه بارگذاری شده بود، ابتدا فقط داده‌های نمونه قبلی پاک می‌شوند تا تکراری نشوند
          const oldSampleBldIds = new Set(DB.state.buildings.filter(b => b.isSample === true).map(b => b.id));
          if (oldSampleBldIds.size > 0) {
            const cols = [
              'units', 'persons', 'accounts', 'charges', 'discounts', 'autoChargePatterns',
              'receipts', 'payments', 'expenses', 'transfers', 'tasks', 'repairs',
              'notices', 'documents', 'buildingRules', 'autoChargeIssueLogs', 'reserveTransactions', 'unitAccountTransfers'
            ];
            cols.forEach(c => {
              if (Array.isArray(DB.state[c])) {
                DB.state[c] = DB.state[c].filter(it => !it.isSample && !oldSampleBldIds.has(it.buildingId));
              }
            });
            DB.state.contractors = (DB.state.contractors || []).filter(c => !c.isSample);
            DB.state.buildings = (DB.state.buildings || []).filter(b => !b.isSample);
            DB.state.auditLogs = (DB.state.auditLogs || []).filter(lg => !lg.isSample && !oldSampleBldIds.has(lg.buildingId));
            if (oldSampleBldIds.has(DB.state.settings.activeBuildingId)) DB.state.settings.activeBuildingId = '';
          }

          const jy = Jalali.todayParts().jy;
          const months = [
            { m: '01', name: 'فروردین', dueDay: '05', payOnTimeDay: '04', payLateDay: '14' },
            { m: '02', name: 'اردیبهشت', dueDay: '05', payOnTimeDay: '03', payLateDay: '16' },
            { m: '03', name: 'خرداد', dueDay: '05', payOnTimeDay: '05', payLateDay: '18' },
            { m: '04', name: 'تیر', dueDay: '05', payOnTimeDay: '02', payLateDay: '15' },
            { m: '05', name: 'مرداد', dueDay: '05', payOnTimeDay: '04', payLateDay: '19' },
            { m: '06', name: 'شهریور', dueDay: '05', payOnTimeDay: '03', payLateDay: '12' },
            { m: '07', name: 'مهر', dueDay: '05', payOnTimeDay: '05', payLateDay: '17' },
            { m: '08', name: 'آبان', dueDay: '05', payOnTimeDay: '04', payLateDay: '20' },
            { m: '09', name: 'آذر', dueDay: '05', payOnTimeDay: '04', payLateDay: '15' }
          ];

          // پیمانکاران مشترک نمونه
          const conLift = {
            id: DB.uid('con'),
            recordCode: AuditEngine.nextCode('contractors'),
            name: 'شرکت فنی مهندسی آسانسور فراز',
            activity: 'سرویس و نگهداری آسانسور',
            mobile: '09123344556',
            cardNo: '6037-9918-4412-8890',
            openingAmount: 0,
            openingType: '',
            active: true,
            isSample: true
          };
          const conClean = {
            id: DB.uid('con'),
            recordCode: AuditEngine.nextCode('contractors'),
            name: 'مؤسسه خدمات نظافتی پاک‌گستر',
            activity: 'نظافت مشاعات و فضای سبز',
            mobile: '09127788990',
            cardNo: '6104-3378-1122-3344',
            openingAmount: 5000000,
            openingType: 'creditor',
            active: true,
            isSample: true
          };
          const conMec = {
            id: DB.uid('con'),
            recordCode: AuditEngine.nextCode('contractors'),
            name: 'تأسیسات حرارتی و برودتی دماوند',
            activity: 'تعمیر و نگهداری موتورخانه و پمپ',
            mobile: '09125566778',
            cardNo: '6219-8610-5544-2211',
            openingAmount: 0,
            openingType: '',
            active: true,
            isSample: true
          };
          const conSec = {
            id: DB.uid('con'),
            recordCode: AuditEngine.nextCode('contractors'),
            name: 'شرکت حفاظتی و الکترونیک ایمن‌سازان',
            activity: 'نگهبانی و سیستم‌های نظارتی',
            mobile: '09129900112',
            cardNo: '5892-1011-7788-9900',
            openingAmount: 0,
            openingType: '',
            active: true,
            isSample: true
          };
          DB.state.contractors.push(conLift, conClean, conMec, conSec);

          const buildingConfigs = [
            {
              name: 'مجتمع مسکونی نگین (۴ واحدی)',
              type: 'مسکونی',
              floors: 2,
              totalUnits: 4,
              address: 'تهران، سعادت‌آباد، خیابان سرو غربی، پلاک ۱۴',
              baseCharge: 12000000,
              units: [
                { no: '1', floor: 1, area: 110, res: 3, owner: 'مهندس امیرحسین رضایی', tenant: '', openAmt: 0, openType: '', profile: 'ontime' },
                { no: '2', floor: 1, area: 115, res: 4, owner: 'دکتر سارا کریمی', tenant: 'علیرضا محمدی', openAmt: 4000000, openType: 'creditor', profile: 'ontime' },
                { no: '3', floor: 2, area: 120, res: 2, owner: 'حمیدرضا صادقی', tenant: '', openAmt: 6000000, openType: 'debtor', profile: 'late' },
                { no: '4', floor: 2, area: 125, res: 3, owner: 'مریم جعفری', tenant: 'نیما کاظمی', openAmt: 0, openType: '', profile: 'debtor_partial' }
              ]
            },
            {
              name: 'ساختمان اداری و تجاری پارس (۶ واحدی)',
              type: 'اداری',
              floors: 3,
              totalUnits: 6,
              address: 'تهران، خیابان مطهری، نرسیده به سهروردی، پلاک ۸۲',
              baseCharge: 22000000,
              units: [
                { no: '101', floor: 1, area: 95, res: 4, owner: 'شرکت بازرگانی سپهر', tenant: '', openAmt: 0, openType: '', profile: 'ontime' },
                { no: '102', floor: 1, area: 100, res: 5, owner: 'دفتر وکالت دکتر امینی', tenant: '', openAmt: 5000000, openType: 'creditor', profile: 'ontime' },
                { no: '201', floor: 2, area: 110, res: 6, owner: 'مؤسسه حسابرسی تراز', tenant: '', openAmt: 0, openType: '', profile: 'late' },
                { no: '202', floor: 2, area: 110, res: 4, owner: 'کلینیک تخصصی مهر', tenant: 'دکتر پویا فرهادی', openAmt: 8000000, openType: 'debtor', profile: 'late' },
                { no: '301', floor: 3, area: 130, res: 7, owner: 'هلدینگ فناوری آریا', tenant: '', openAmt: 0, openType: '', profile: 'debtor_partial' },
                { no: '302', floor: 3, area: 130, res: 5, owner: 'آژانس تبلیغاتی ایده نو', tenant: '', openAmt: 11000000, openType: 'debtor', profile: 'debtor_unpaid' }
              ]
            },

          ];

          let firstCreatedBuildingId = '';

          buildingConfigs.forEach((cfg, bIdx) => {
            const bld = {
              id: DB.uid('bld'),
              recordCode: AuditEngine.nextCode('buildings'),
              name: cfg.name,
              type: cfg.type,
              floors: cfg.floors,
              totalUnits: cfg.totalUnits,
              startDate: `${jy}/01/01`,
              address: cfg.address,
              active: true,
              archived: false,
              isSample: true,
              createdAt: `${jy}/01/01`
            };
            DB.state.buildings.push(bld);
            if (bIdx === 0) firstCreatedBuildingId = bld.id;

            // حساب بانکی و صندوق نقدی مستقل هر ساختمان
            const accBank = {
              id: DB.uid('acc'),
              recordCode: AuditEngine.nextCode('accounts'),
              buildingId: bld.id,
              type: 'bank',
              name: `حساب جاری بانک ملت - ${cfg.name.split('(')[0].trim()}`,
              bankName: 'بانک ملت',
              accountNo: `44981020${bIdx + 1}`,
              openingBalance: (bIdx + 1) * 25000000,
              openingDate: `${jy}/01/01`,
              active: true,
              isSample: true
            };
            const accCash = {
              id: DB.uid('acc'),
              recordCode: AuditEngine.nextCode('accounts'),
              buildingId: bld.id,
              type: 'cash',
              name: 'صندوق تنخواه نقدی ساختمان',
              bankName: '',
              accountNo: '',
              openingBalance: (bIdx + 1) * 5000000,
              openingDate: `${jy}/01/01`,
              active: true,
              isSample: true
            };
            DB.state.accounts.push(accBank, accCash);

            // واحدها و اشخاص
            const unitObjs = cfg.units.map((uCfg, uIdx) => {
              const ownerObj = {
                id: DB.uid('prs'),
                recordCode: AuditEngine.nextCode('persons'),
                buildingId: bld.id,
                fullName: uCfg.owner,
                role: 'مالک',
                unitId: '',
                mobile: `0912100${bIdx}${String(uIdx + 1).padStart(2, '0')}`,
                active: true,
                isSample: true
              };
              DB.state.persons.push(ownerObj);

              let tenantObj = null;
              if (uCfg.tenant) {
                tenantObj = {
                  id: DB.uid('prs'),
                  recordCode: AuditEngine.nextCode('persons'),
                  buildingId: bld.id,
                  fullName: uCfg.tenant,
                  role: 'مستأجر',
                  unitId: '',
                  mobile: `0935200${bIdx}${String(uIdx + 1).padStart(2, '0')}`,
                  active: true,
                  isSample: true
                };
                DB.state.persons.push(tenantObj);
              }

              const unitObj = {
                id: DB.uid('unt'),
                recordCode: AuditEngine.nextCode('units'),
                buildingId: bld.id,
                unitNumber: uCfg.no,
                floor: uCfg.floor,
                area: uCfg.area,
                residentsCount: uCfg.res,
                parkingCount: Number(uCfg.parking ?? 1),
                ownerId: ownerObj.id,
                tenantId: tenantObj ? tenantObj.id : '',
                openingAmount: uCfg.openAmt,
                openingType: uCfg.openType,
                startDate: `${jy}/01/01`,
                active: true,
                isSample: true
              };
              ownerObj.unitId = unitObj.id;
              if (tenantObj) tenantObj.unitId = unitObj.id;
              DB.state.units.push(unitObj);
              return { unitObj, profile: uCfg.profile };
            });

            // الگوی صدور خودکار شارژ هر ساختمان
            const patObj = {
              id: DB.uid('pat'),
              recordCode: AuditEngine.nextCode('autoChargePatterns'),
              buildingId: bld.id,
              title: 'شارژ جاری ساختمان',
              chargeNature: 'current', categoryType: 'current',
              frequency: 'ماهانه',
              method: 'area',
              totalAmount: cfg.baseCharge,
              startDate: `${jy}/01/01`,
              graceDays: 5,
              active: true,
              isSample: true
            };
            DB.state.autoChargePatterns.push(patObj);

            // ایجاد تراکنش‌های کامل ۹ ماه (فروردین تا آذر)
            months.forEach((mo, mIdx) => {
              const issueDate = `${jy}/${mo.m}/01`;
              const dueDate = `${jy}/${mo.m}/${mo.dueDay}`;
              const rawDist = Actions.calculateDistribution(
                unitObjs.map(x => x.unitObj),
                patObj.method,
                cfg.baseCharge
              );
              let roundedAllocated = 0;
              const dist = rawDist.map((item, index) => {
                const rounded = index === rawDist.length - 1
                  ? cfg.baseCharge - roundedAllocated
                  : Math.round(item.amount / 100000) * 100000;
                roundedAllocated += rounded;
                return { ...item, amount: rounded };
              });

              dist.forEach((dItem, dIdx) => {
                const prof = unitObjs[dIdx].profile;
                const chgRec = {
                  id: DB.uid('chg'),
                  recordCode: AuditEngine.nextCode('charges'),
                  buildingId: bld.id,
                  unitId: dItem.unit.id,
                  title: `شارژ ماهانه ${mo.name} ${Num.toDisplayDigits(jy)}`,
                  chargeType: 'شارژ جاری', categoryType: 'current', chargeNature: 'current', issuanceType: 'automatic',
                  issueDate,
                  dueDate,
                  amount: dItem.amount,
                  isSample: true
                };
                DB.state.charges.push(chgRec);

                // دریافت‌ها بر اساس پروفایل هر واحد برای پوشش کامل حالت‌های خوش‌حساب، تأخیری و بدهکار
                if (prof === 'ontime') {
                  const recCode = AuditEngine.nextCode('receipts');
                  DB.state.receipts.push({
                    id: DB.uid('rec'),
                    recordCode: recCode,
                    voucherNo: recCode,
                    buildingId: bld.id,
                    payerType: 'unit',
                    unitId: dItem.unit.id,
                    payerPartyType: (dItem.unit.tenantId && mIdx % 2 === 0) ? 'tenant' : 'owner',
                    payerPersonId: (dItem.unit.tenantId && mIdx % 2 === 0) ? dItem.unit.tenantId : dItem.unit.ownerId,
                    chargeAllocations: [{ chargeId: chgRec.id, amount: dItem.amount }],
                    date: `${jy}/${mo.m}/${mo.payOnTimeDay}`,
                    amount: dItem.amount,
                    accountId: accBank.id,
                    method: 'کارت به کارت / انتقال بانکی',
                    refNo: `98${bIdx + 1}${mo.m}${dIdx + 1}4`,
                    desc: `پرداخت کامل شارژ ${mo.name}`,
                    isSample: true
                  });
                } else if (prof === 'late') {
                  const recCode = AuditEngine.nextCode('receipts');
                  DB.state.receipts.push({
                    id: DB.uid('rec'),
                    recordCode: recCode,
                    voucherNo: recCode,
                    buildingId: bld.id,
                    payerType: 'unit',
                    unitId: dItem.unit.id,
                    payerPartyType: (dItem.unit.tenantId && mIdx % 2 === 0) ? 'tenant' : 'owner',
                    payerPersonId: (dItem.unit.tenantId && mIdx % 2 === 0) ? dItem.unit.tenantId : dItem.unit.ownerId,
                    chargeAllocations: [{ chargeId: chgRec.id, amount: dItem.amount }],
                    date: `${jy}/${mo.m}/${mo.payLateDay}`,
                    amount: dItem.amount,
                    accountId: accBank.id,
                    method: 'دستگاه کارتخوان (POS)',
                    refNo: `77${bIdx + 1}${mo.m}${dIdx + 1}9`,
                    desc: `پرداخت شارژ ${mo.name} (با تأخیر)`,
                    isSample: true
                  });
                } else if (prof === 'debtor_partial') {
                  // تا ماه هفتم کامل پرداخت کرده و در آبان و آذر پرداخت جزئی داشته است
                  const payAmt = mIdx < 7 ? dItem.amount : Math.round(dItem.amount * 0.5);
                  const recCode = AuditEngine.nextCode('receipts');
                  DB.state.receipts.push({
                    id: DB.uid('rec'),
                    recordCode: recCode,
                    voucherNo: recCode,
                    buildingId: bld.id,
                    payerType: 'unit',
                    unitId: dItem.unit.id,
                    payerPartyType: (dItem.unit.tenantId && mIdx % 2 === 0) ? 'tenant' : 'owner',
                    payerPersonId: (dItem.unit.tenantId && mIdx % 2 === 0) ? dItem.unit.tenantId : dItem.unit.ownerId,
                    chargeAllocations: [{ chargeId: chgRec.id, amount: payAmt }],
                    date: `${jy}/${mo.m}/10`,
                    amount: payAmt,
                    accountId: accBank.id,
                    method: 'کارت به کارت / انتقال بانکی',
                    refNo: `65${bIdx + 1}${mo.m}${dIdx + 1}2`,
                    desc: mIdx < 7 ? `پرداخت شارژ ${mo.name}` : `پرداخت علی‌الحساب شارژ ${mo.name}`,
                    isSample: true
                  });
                } else if (prof === 'debtor_unpaid') {
                  // فقط تا ماه ششم پرداخت کرده و سه‌ماهه پاییز را بدهکار است
                  if (mIdx < 6) {
                    const recCode = AuditEngine.nextCode('receipts');
                    DB.state.receipts.push({
                      id: DB.uid('rec'), recordCode: recCode, voucherNo: recCode, buildingId: bld.id,
                      payerType: 'unit', unitId: dItem.unit.id,
                      payerPartyType: (dItem.unit.tenantId && mIdx % 2 === 0) ? 'tenant' : 'owner',
                      payerPersonId: (dItem.unit.tenantId && mIdx % 2 === 0) ? dItem.unit.tenantId : dItem.unit.ownerId,
                      chargeAllocations: [{ chargeId: chgRec.id, amount: dItem.amount }],
                      date: `${jy}/${mo.m}/11`, amount: dItem.amount, accountId: accBank.id,
                      method: 'کارت به کارت / انتقال بانکی', refNo: `54${bIdx + 1}${mo.m}${dIdx + 1}8`,
                      desc: `پرداخت شارژ ${mo.name}`, isSample: true
                    });
                  }
                }

                // نمونه شارژ غیرجاری/سرمایه‌ای و دریافت از مالک برای نمایش کارتکس شماره ۳
                if (mIdx === 4) {
                  const capAmount = Math.max(1000000, Math.round(dItem.amount * 0.85));
                  const capCharge = {
                    id: DB.uid('chg'), recordCode: AuditEngine.nextCode('charges'), buildingId: bld.id, unitId: dItem.unit.id,
                    title: 'شارژ غیرجاری ساختمان — مشارکت در بازسازی پشت‌بام', chargeType: 'شارژ غیرجاری/سرمایه‌ای',
                    categoryType: 'non_current', chargeNature: 'non_current', issuanceType: 'manual', issueDate, dueDate,
                    amount: capAmount, isSample: true
                  };
                  DB.state.charges.push(capCharge);
                  const capitalPaid = Math.round(capAmount * (dIdx % 2 === 0 ? 0.65 : 0.4));
                  if (capitalPaid > 0) {
                    const capReceiptCode = AuditEngine.nextCode('receipts');
                    DB.state.receipts.push({
                      id: DB.uid('rec'), recordCode: capReceiptCode, voucherNo: capReceiptCode, buildingId: bld.id,
                      payerType: 'unit', unitId: dItem.unit.id, payerPartyType: 'owner', payerPersonId: dItem.unit.ownerId,
                      chargeAllocations: [{ chargeId: capCharge.id, amount: capitalPaid }], date: `${jy}/${mo.m}/25`,
                      amount: capitalPaid, accountId: accBank.id, method: 'کارت به کارت / انتقال بانکی',
                      refNo: `CAP-${bIdx+1}-${dIdx+1}`, desc: `پرداخت بابت شارژ غیرجاری بازسازی پشت‌بام واحد ${dItem.unit.unitNumber}`, isSample: true
                    });
                  }
                }
              });

              // نمونه تسویه گروهی شارژ جاری برای واحدی که چند شارژ معوق دارد
              if (mIdx === 8) {
                const debtorUnit = unitObjs.find(x => x.profile === 'debtor_unpaid')?.unitObj;
                if (debtorUnit) {
                  const pending = DB.state.charges.filter(c => c.buildingId === bld.id && c.unitId === debtorUnit.id && !FinanceEngine.isNonCurrentCharge(c) && Jalali.compare(c.issueDate, `${jy}/07/01`) >= 0)
                    .map(c => ({c, balance: FinanceEngine.getChargeOutstanding(c.id)})).filter(x => x.balance > 0)
                    .sort((a,z)=>Jalali.compare(a.c.issueDate,z.c.issueDate)).slice(0,2);
                  const groupTotal = pending.reduce((sum,x)=>sum+x.balance,0);
                  const groupAmount = Math.round(groupTotal * 0.7);
                  if (pending.length && groupAmount > 0) {
                    let left = groupAmount; const allocations=[];
                    pending.forEach(x=>{if(left<=0)return;const applied=Math.min(left,x.balance);allocations.push({chargeId:x.c.id,amount:applied});left-=applied;});
                    const groupCode=AuditEngine.nextCode('receipts');
                    DB.state.receipts.push({id:DB.uid('rec'),recordCode:groupCode,voucherNo:groupCode,buildingId:bld.id,payerType:'unit',unitId:debtorUnit.id,
                      payerPartyType:debtorUnit.tenantId?'tenant':'owner',payerPersonId:debtorUnit.tenantId||debtorUnit.ownerId,chargeAllocations:allocations,
                      groupSelectedChargeIds:pending.map(x=>x.c.id),groupSettlement:true,receiptPurpose:'group_charge',date:`${jy}/09/27`,amount:groupAmount,
                      accountId:accBank.id,method:'کارت به کارت / انتقال بانکی',refNo:`GR-${bIdx+1}-09`,
                      desc:`پرداخت قسمتی از تسویه گروهی شارژ — اسناد ${pending.map(x=>x.c.recordCode).join('، ')}`,isSample:true});
                  }
                }
              }

              // ثبت سابقه صدور خودکار شارژ برای فروردین تا آذر
              DB.state.autoChargeIssueLogs.push({
                id: DB.uid('aclog'),
                buildingId: bld.id,
                patternId: patObj.id,
                patternCode: patObj.recordCode,
                patternTitle: patObj.title,
                periodKey: `${jy}-${mo.m}`,
                periodLabel: `${mo.name} ${Num.toDisplayDigits(jy)}`,
                issuedDate: issueDate,
                issuedTime: '09:15:00',
                isReissue: false,
                attemptNumber: 1,
                unitsCount: unitObjs.length,
                totalAmount: cfg.baseCharge,
                status: 'موفق',
                isSample: true
              });

              // هزینه‌ها و پرداخت‌های ماهانه متنوع مطابق کدینگ استاندارد
              const liftAmt = (bIdx + 1) * 2800000;
              const cleanAmt = (bIdx + 1) * 3200000;
              const energyAmt = (bIdx + 1) * 1900000;

              DB.state.expenses.push(
                {
                  id: DB.uid('exp'),
                  recordCode: AuditEngine.nextCode('expenses'),
                  buildingId: bld.id,
                  groupId: 'eg_120',
                  headId: 'eh_120_001',
                  title: `سرویس و نگهداری ماهانه آسانسور - ${mo.name}`,
                  contractorId: conLift.id,
                  date: `${jy}/${mo.m}/12`,
                  amount: liftAmt,
                  paidAmount: liftAmt,
                  accountId: accBank.id,
                  invoiceNo: `INV-${bIdx + 1}${mo.m}1`,
                  desc: 'بازدید دوره‌ای و روغن‌کاری ریل‌ها',
                  isSample: true
                },
                {
                  id: DB.uid('exp'),
                  recordCode: AuditEngine.nextCode('expenses'),
                  buildingId: bld.id,
                  groupId: 'eg_150',
                  headId: 'eh_150_002',
                  title: `نظافت راه‌پله، لابی و پارکینگ - ${mo.name}`,
                  contractorId: conClean.id,
                  date: `${jy}/${mo.m}/18`,
                  amount: cleanAmt,
                  paidAmount: mIdx === 8 ? 0 : cleanAmt,
                  accountId: mIdx === 8 ? '' : accCash.id,
                  invoiceNo: `INV-${bIdx + 1}${mo.m}2`,
                  desc: 'نظافت هفتگی مشاعات ساختمان',
                  isSample: true
                },
                {
                  id: DB.uid('exp'),
                  recordCode: AuditEngine.nextCode('expenses'),
                  buildingId: bld.id,
                  groupId: 'eg_110',
                  headId: 'eh_110_001',
                  title: `قبض برق و آب مشاعات دوره ${mo.name}`,
                  contractorId: '',
                  date: `${jy}/${mo.m}/24`,
                  amount: energyAmt,
                  paidAmount: energyAmt,
                  accountId: accBank.id,
                  invoiceNo: `EL-${bIdx + 1}${mo.m}`,
                  desc: 'پرداخت قبوض مشترک مشاعات',
                  isSample: true
                }
              );

              const pCode1 = AuditEngine.nextCode('payments');
              DB.state.payments.push({
                id: DB.uid('pay'),
                recordCode: pCode1,
                voucherNo: pCode1,
                buildingId: bld.id,
                payeeType: 'contractor',
                contractorId: conLift.id,
                date: `${jy}/${mo.m}/13`,
                amount: liftAmt,
                accountId: accBank.id,
                refNo: `TR-${bIdx + 1}${mo.m}1`,
                desc: `تسویه سرویس آسانسور ${mo.name}`,
                isSample: true
              });

              if (mIdx < 8) {
                const pCode2 = AuditEngine.nextCode('payments');
                DB.state.payments.push({
                  id: DB.uid('pay'),
                  recordCode: pCode2,
                  voucherNo: pCode2,
                  buildingId: bld.id,
                  payeeType: 'contractor',
                  contractorId: conClean.id,
                  date: `${jy}/${mo.m}/19`,
                  amount: cleanAmt,
                  accountId: accCash.id,
                  refNo: `CS-${bIdx + 1}${mo.m}2`,
                  desc: `پرداخت هزینه نظافت ${mo.name}`,
                  isSample: true
                });
              }

              // در ماه‌های مهر و آبان هزینه تأسیسات و بازسازی هم ثبت می‌شود
              if (mIdx === 6 || mIdx === 7) {
                const mecAmt = (bIdx + 1) * 4500000;
                DB.state.expenses.push({
                  id: DB.uid('exp'),
                  recordCode: AuditEngine.nextCode('expenses'),
                  buildingId: bld.id,
                  groupId: 'eg_130',
                  headId: 'eh_130_001',
                  title: `سرویس پاییزه موتورخانه و مشعل - ${mo.name}`,
                  contractorId: conMec.id,
                  date: `${jy}/${mo.m}/15`,
                  amount: mecAmt,
                  paidAmount: Math.round(mecAmt * 0.5),
                  accountId: accBank.id,
                  invoiceNo: `MEC-${bIdx + 1}${mo.m}`,
                  desc: 'هواگیری و تنظیم مشعل شوفاژخانه',
                  isSample: true
                });
                const pCodeMec = AuditEngine.nextCode('payments');
                DB.state.payments.push({
                  id: DB.uid('pay'),
                  recordCode: pCodeMec,
                  voucherNo: pCodeMec,
                  buildingId: bld.id,
                  payeeType: 'contractor',
                  contractorId: conMec.id,
                  date: `${jy}/${mo.m}/16`,
                  amount: Math.round(mecAmt * 0.5),
                  accountId: accBank.id,
                  refNo: `TRM-${bIdx + 1}${mo.m}`,
                  desc: `علی‌الحساب سرویس موتورخانه ${mo.name}`,
                  isSample: true
                });
              }
            });

            // هزینه‌های تکمیلی نمونه برای نمایش روش‌های مختلف تسهیم و تفکیک جاری/سرمایه‌ای
            const extraExpenseSpecs = [
              { groupId:'eg_100', headId:'eh_100_001', title:'حق‌الزحمه ماهانه سرایدار', amount: 6800000 + bIdx*900000, method:'equal', categoryType:'current', responsible:'tenant' },
              { groupId:'eg_110', headId:'eh_110_002', title:'قبض گاز موتورخانه', amount: 9200000 + bIdx*1200000, method:'area', categoryType:'current', responsible:'owner' },
              { groupId:'eg_140', headId:'eh_140_001', title:'سرویس پمپ و مخزن آب', amount: 3600000 + bIdx*500000, method:'residents', categoryType:'current', responsible:'tenant' },
              { groupId:'eg_160', headId:'eh_160_003', title:'تعویض لامپ و تعمیر روشنایی مشاعات', amount: 2100000 + bIdx*300000, method:'equal', categoryType:'current', responsible:'unit' },
              { groupId:'eg_180', headId:'eh_180_001', title:'حق‌الزحمه مدیریت و امور حسابداری', amount: 4500000 + bIdx*700000, method:'equal', categoryType:'current', responsible:'owner' },
              { groupId:'eg_190', headId:'eh_190_001', title:'بیمه سالانه ساختمان', amount: 7800000 + bIdx*1000000, method:'area', categoryType:'current', responsible:'owner' },
              { groupId:'eg_300', headId:'eh_300_001', title:'بازسازی و آب‌بندی پشت‌بام', amount: 48000000 + bIdx*12000000, method:'area', categoryType:'non_current', responsible:'owner' },
              { groupId:'eg_300', headId:'eh_300_002', title:'تعویض تابلو فرمان و بازسازی آسانسور', amount: 36000000 + bIdx*9000000, method:'equal', categoryType:'non_current', responsible:'owner' },
              { groupId:'eg_310', headId:'eh_310_001', title:'خرید و نصب پمپ اصلی موتورخانه', amount: 26500000 + bIdx*6500000, method:'area', categoryType:'non_current', responsible:'owner' }
            ];
            extraExpenseSpecs.forEach((sp, ix) => {
              const exp = {
                id: DB.uid('exp'), recordCode: AuditEngine.nextCode('expenses'), buildingId: bld.id,
                groupId: sp.groupId, headId: sp.headId, title: sp.title, contractorId: ix % 2 ? conMec.id : conLift.id,
                date: `${jy}/${String(5 + (ix % 4)).padStart(2,'0')}/${String(10 + ix).padStart(2,'0')}`,
                amount: sp.amount, paidAmount: Math.round(sp.amount * (ix % 3 === 0 ? 1 : 0.6)),
                accountId: accBank.id, invoiceNo: `SAMPLE-${bIdx+1}-${ix+1}`, desc: 'سند نمونه برای نمایش کدینگ و تسهیم هزینه',
                categoryType: sp.categoryType, allocationMethod: sp.method, responsibleType: sp.categoryType === 'non_current' || sp.responsible === 'owner' ? 'owner' : 'resident', isSample: true
              };
              const weights = unitObjs.map(x => sp.method === 'area' ? Number(x.unitObj.area || 0) : sp.method === 'residents' ? Number(x.unitObj.residentsCount || 0) : sp.method === 'parking' ? Number(x.unitObj.parkingCount || 0) : 1);
              const totalWeight = weights.reduce((a,v) => a+v, 0) || unitObjs.length;
              let allocated = 0;
              exp.allocations = unitObjs.map((x, i) => {
                const amount = i === unitObjs.length - 1 ? sp.amount - allocated : Math.round((sp.amount * (weights[i] || 1) / totalWeight) / 10000) * 10000;
                allocated += amount;
                const hasTenant = !!x.unitObj.tenantId;
                // هزینه‌های جاری نمونه در واحدهای استیجاری گاهی به مستأجر و گاهی به مالک منتسب شده‌اند؛ سرمایه‌ای همیشه مالک.
                const responsibleType = sp.categoryType === 'non_current' || sp.responsible === 'owner' || (sp.responsible === 'tenant' && !hasTenant) ? 'owner' : (sp.responsible === 'tenant' ? 'tenant' : 'unit');
                return { unitId: x.unitObj.id, amount, responsibleType };
              });
              DB.state.expenses.push(exp);
            });

            // پوشش تمام سرفصل‌های کدینگ: برای هر سرفصل رسمی حداقل یک سند نمونه در هر ساختمان ثبت می‌شود.
            const missingHeads = OFFICIAL_CODING_HEADS.filter(head => !DB.state.expenses.some(exp => exp.buildingId === bld.id && exp.headId === head.id));
            missingHeads.forEach((head, headIndex) => {
              const group = DB.state.expenseGroups.find(g => g.id === head.groupId);
              const isCapital = group?.categoryType === 'non_current';
              const method = head.defaultAllocationMethod || 'equal';
              const amount = Math.round((850000 + (headIndex + 1) * 275000 + bIdx * 425000) / 100000) * 100000;
              const weights = unitObjs.map(x => method === 'area' ? Number(x.unitObj.area || 0) : method === 'residents' ? Number(x.unitObj.residentsCount || 0) : method === 'parking' ? Number(x.unitObj.parkingCount || 0) : 1);
              const totalWeight = weights.reduce((a,v)=>a+v,0) || unitObjs.length;
              let usedAmount = 0;
              const expense = {
                id: DB.uid('exp'), recordCode: AuditEngine.nextCode('expenses'), buildingId: bld.id,
                groupId: head.groupId, headId: head.id, title: `نمونه ${head.title}`,
                contractorId: headIndex % 2 ? conMec.id : conSec.id,
                date: `${jy}/09/${String((headIndex % 20) + 1).padStart(2,'0')}`,
                amount, paidAmount: Math.round(amount * (headIndex % 3 === 0 ? 1 : 0.5)), accountId: accBank.id,
                invoiceNo: `HEAD-${bIdx+1}-${head.code}`, desc: `سند نمایشی برای سرفصل ${head.code}`,
                categoryType: isCapital ? 'non_current' : 'current', allocationMethod: method,
                responsibleType: isCapital ? 'owner' : (head.defaultResponsibleType || 'resident'), isSample: true
              };
              expense.allocations = unitObjs.map((x,i) => {
                const share = i === unitObjs.length - 1 ? amount - usedAmount : Math.round((amount * (weights[i] || 1) / totalWeight) / 10000) * 10000;
                usedAmount += share;
                return { unitId: x.unitObj.id, amount: share, responsibleType: isCapital || head.defaultResponsibleType === 'owner' || !x.unitObj.tenantId ? 'owner' : 'tenant' };
              });
              DB.state.expenses.push(expense);
            });

            // برای چند واحد، واریزی صندوق ذخیره ثبت می‌شود تا گردش اعتبار سرمایه‌ای هم قابل مشاهده باشد.
            unitObjs.filter((x, i) => i % 2 === 0).forEach((x, i) => {
              const reserveCode = AuditEngine.nextCode('receipts');
              DB.state.receipts.push({ id: DB.uid('rec'), recordCode: reserveCode, voucherNo: reserveCode, buildingId: bld.id,
                payerType: 'unit', unitId: x.unitObj.id, payerPartyType: 'owner', payerPersonId: x.unitObj.ownerId, receiptPurpose: 'reserve', date: `${jy}/04/${String(8+i).padStart(2,'0')}`,
                amount: 2500000 + i*500000, accountId: accBank.id, method: 'واریز بانکی', refNo: `RSV-${bIdx+1}-${i+1}`,
                desc: 'واریز سهم صندوق ذخیره و تعمیرات اساسی', isSample: true });
            });

            // تخصیص هزینه‌های ماهانه تکرارشونده نیز ذخیره می‌شود تا کارتکس‌ها کامل باشند.
            DB.state.expenses.filter(e => e.buildingId === bld.id && !e.allocations).forEach((exp, ei) => {
              const grp = DB.state.expenseGroups.find(g => g.id === exp.groupId);
              const isCapital = grp?.categoryType === 'non_current';
              const method = exp.headId === 'eh_110_001' ? 'equal' : exp.headId === 'eh_150_002' ? 'equal' : exp.headId === 'eh_130_001' ? 'area' : 'equal';
              const weights = unitObjs.map(x => method === 'area' ? Number(x.unitObj.area || 0) : method === 'residents' ? Number(x.unitObj.residentsCount || 0) : 1);
              const totalWeight = weights.reduce((a,v)=>a+v,0) || unitObjs.length;
              let used = 0;
              exp.categoryType = isCapital ? 'non_current' : 'current';
              exp.allocationMethod = method;
              const expHead = DB.state.expenseHeads.find(h=>h.id===exp.headId);
              exp.responsibleType = isCapital ? 'owner' : (expHead?.defaultResponsibleType || 'resident');
              exp.allocations = unitObjs.map((x,i) => {
                const amount = i === unitObjs.length-1 ? Number(exp.amount||0)-used : Math.round((Number(exp.amount||0)*(weights[i]||1)/totalWeight)/10000)*10000;
                used += amount;
                return { unitId:x.unitObj.id, amount, responsibleType:isCapital || expHead?.defaultResponsibleType === 'owner' || !x.unitObj.tenantId ? 'owner' : 'tenant' };
              });
            });

            // تطبیق پرداخت‌های نمونه با مبلغ پرداخت‌شده هر فاکتور؛ مانده بانک/صندوق باید از اسناد واقعی دریافت و پرداخت به دست آید.
            DB.state.expenses.filter(e => e.buildingId === bld.id && Number(e.paidAmount || 0) > 0).forEach(exp => {
              const linkedPaid = DB.state.payments.reduce((sum, pay) => {
                if (pay.expenseId === exp.id) return sum + Number(pay.amount || 0);
                return sum + (pay.invoiceAllocations || []).filter(a => a.expenseId === exp.id).reduce((v, a) => v + Number(a.amountApplied || 0), 0);
              }, 0);
              let missingPaid = Math.max(0, Number(exp.paidAmount || 0) - linkedPaid);
              if (missingPaid <= 0) return;
              // پرداخت‌های ماهانه‌ای که قبلاً ثبت شده‌اند به فاکتور متناظر متصل می‌شوند تا دوباره از حساب کسر نشوند.
              const candidate = DB.state.payments.find(pay => pay.buildingId === bld.id && !pay.expenseId && !(pay.invoiceAllocations || []).length && pay.contractorId === (exp.contractorId || '') && pay.accountId === (exp.accountId || '') && Number(pay.amount || 0) === missingPaid);
              if (candidate) {
                candidate.expenseId = exp.id;
                candidate.expensePaymentType = 'settlement';
                candidate.desc = candidate.desc || `تسویه فاکتور ${exp.invoiceNo || exp.recordCode}`;
                return;
              }
              const payCode = AuditEngine.nextCode('payments');
              DB.state.payments.push({
                id: DB.uid('pay'), recordCode: payCode, voucherNo: payCode, buildingId: bld.id,
                payeeType: 'contractor', contractorId: exp.contractorId || '', date: exp.lastPaymentDate || exp.date,
                amount: missingPaid, accountId: exp.accountId || accBank.id, refNo: exp.invoiceNo || exp.recordCode || '',
                expenseId: exp.id, expensePaymentType: 'settlement', desc: `پرداخت ثبت‌شده بابت فاکتور ${exp.invoiceNo || exp.recordCode} — ${exp.title}`, isSample: true
              });
            });

            // نمونه تسویه گروهی چند فاکتور پیمانکار با تخصیص واقعی به هر فاکتور
            const groupInvoices = DB.state.expenses.filter(e => e.buildingId === bld.id && e.contractorId === conMec.id)
              .map(e => ({e, balance: Math.max(0, Number(e.amount||0) + Number(e.carriedIn||0) - Number(e.paidAmount||0) - Number(e.carriedOut||0))}))
              .filter(x => x.balance > 0).sort((a,z)=>Jalali.compare(a.e.date,z.e.date)).slice(0,2);
            const groupInvoiceTotal = groupInvoices.reduce((sum,x)=>sum+x.balance,0);
            const groupPayAmount = Math.round(groupInvoiceTotal * 0.55);
            if (groupInvoices.length && groupPayAmount > 0) {
              let left = groupPayAmount; const invoiceAllocations=[];
              groupInvoices.forEach(x=>{if(left<=0)return;const applied=Math.min(left,x.balance);invoiceAllocations.push({expenseId:x.e.id,amountApplied:applied});x.e.paidAmount=Number(x.e.paidAmount||0)+applied;x.e.lastPaymentDate=`${jy}/09/29`;left-=applied;});
              const groupPayCode=AuditEngine.nextCode('payments');
              DB.state.payments.push({id:DB.uid('pay'),recordCode:groupPayCode,voucherNo:groupPayCode,buildingId:bld.id,payeeType:'contractor',contractorId:conMec.id,
                date:`${jy}/09/29`,amount:groupPayAmount,accountId:accBank.id,expensePaymentType:'bulk_settlement',groupSettlement:true,invoiceAllocations,
                desc:`پرداخت قسمتی از تسویه گروهی فاکتورهای پیمانکار ${conMec.name} — شماره فاکتورها: ${groupInvoices.map(x=>`شماره ${x.e.invoiceNo||x.e.recordCode||'-'} (سند ${x.e.recordCode||'-'})`).join('، ')}`,isSample:true});
            }

            // ثبت تخفیف نمونه، انتقال بین حساب، وظیفه، تعمیر و اطلاعیه برای هر ساختمان
            const firstUnit = unitObjs[0].unitObj;
            DB.state.discounts.push({
              id: DB.uid('dsc'),
              recordCode: AuditEngine.nextCode('discounts'),
              buildingId: bld.id,
              unitId: firstUnit.id,
              date: `${jy}/06/05`,
              originalAmount: Math.round(cfg.baseCharge / unitObjs.length),
              percent: 10,
              discountAmount: Math.round((cfg.baseCharge / unitObjs.length) * 0.1),
              netAmount: Math.round((cfg.baseCharge / unitObjs.length) * 0.9),
              reason: 'تخفیف خوش‌حسابی نیم‌سال اول',
              isSample: true
            });

            DB.state.transfers.push({
              id: DB.uid('tr'),
              recordCode: AuditEngine.nextCode('transfers'),
              buildingId: bld.id,
              fromAccountId: accBank.id,
              toAccountId: accCash.id,
              date: `${jy}/07/02`,
              amount: (bIdx + 1) * 4000000,
              desc: 'شارژ تنخواه صندوق نقدی ساختمان',
              isSample: true
            });

            DB.state.tasks.push(
              {
                id: DB.uid('tsk'),
                recordCode: AuditEngine.nextCode('tasks'),
                buildingId: bld.id,
                title: 'تمدید بیمه‌نامه آتش‌سوزی و مسئولیت مدنی ساختمان',
                dueDate: `${jy}/10/15`,
                priority: 'فوری',
                desc: 'استعلام نرخ از سه شرکت بیمه و ارائه به هیئت مدیره',
                status: 'در انتظار',
                isSample: true
              },
              {
                id: DB.uid('tsk'),
                recordCode: AuditEngine.nextCode('tasks'),
                buildingId: bld.id,
                title: 'بازرسی فنی سالانه آسانسور و اخذ گواهی استاندارد',
                dueDate: `${jy}/08/20`,
                priority: 'مهم',
                desc: 'هماهنگی با شرکت بازرسی استاندارد',
                status: 'انجام‌شده',
                isSample: true
              }
            );

            DB.state.repairs.push({
              id: DB.uid('rep'),
              recordCode: AuditEngine.nextCode('repairs'),
              buildingId: bld.id,
              unitId: '',
              date: `${jy}/09/08`,
              title: 'تنظیم جک آرام‌بند درب ورودی پارکینگ و تعویض سنسور روشنایی راهرو',
              priority: 'فوری',
              status: 'در حال اقدام',
              isSample: true
            });

            DB.state.notices.push({
              id: DB.uid('not'),
              recordCode: AuditEngine.nextCode('notices'),
              buildingId: bld.id,
              title: 'اطلاعیه پرداخت به‌موقع شارژ ماهانه و صرفه‌جویی در مصرف انرژی',
              date: `${jy}/09/01`,
              audience: 'کلیه مالکین و ساکنان محترم',
              body: 'با سلام و احترام، به اطلاع ساکنان محترم می‌رساند مهلت پرداخت شارژ ماهانه تا پنجم هر ماه می‌باشد. خواهشمند است جهت جلوگیری از اختلال در سرویس‌دهی مشاعات و موتورخانه، نسبت به تسویه به‌موقع اقدام فرمایید.',
              isSample: true
            });

            // ثبت یک سابقه نمونه در دفتر اصلاحات
            AuditEngine.log(
              'ویرایش',
              'buildings',
              bld,
              `به‌روزرسانی اطلاعات تکمیلی ساختمان نمونه «${bld.name}»`,
              [{ field: 'نشانی ساختمان', before: 'ثبت اولیه', after: bld.address }]
            );
            const lastLog = DB.state.auditLogs[DB.state.auditLogs.length - 1];
            if (lastLog) lastLog.isSample = true;
          });

          if (!DB.state.settings.activeBuildingId && firstCreatedBuildingId) {
            DB.state.settings.activeBuildingId = firstCreatedBuildingId;
          }
          DB.state.setupCompleted = true;
          DB.state.sampleDataVersion = 'MODIRA_SAMPLE_V23';
          DB.save();
          UI.closeModal();
          UI.navigate('dashboard');
          UI.toast('۲ ساختمان نمونه جامع نسخه ۲۳ با اطلاعات مالی و تسهیم هزینه‌ها بارگذاری شدند.');
        }
      };

      /* ======================================================================
         ۱۵. راه‌اندازی برنامه و میانبرهای صفحه‌کلید (Esc و بستن تقویم)
         ====================================================================== */
      window.Num = Num;
      window.Jalali = Jalali;
      window.Attachments = Attachments;
      window.AuditEngine = AuditEngine;
      window.DB = DB;
      window.FinanceEngine = FinanceEngine;
      window.UI = UI;
      window.Pages = Pages;
      window.Modals = Modals;
      window.Actions = Actions;
      window.BackupManager = BackupManager;
      window.ExportUtil = ExportUtil;
      window.SampleData = SampleData;

      document.addEventListener('click', () => {
        Jalali.closePicker();
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (Jalali.activePopup) {
            Jalali.closePicker();
            return;
          }
          const printOv = document.getElementById('printOverlay');
          if (printOv && printOv.classList.contains('open')) {
            UI.closePrintOverlay();
            return;
          }
          const modalBd = document.getElementById('modalBackdrop');
          if (modalBd && modalBd.classList.contains('open')) {
            UI.handleModalBack();
            return;
          }
          if (UI.currentPage !== 'dashboard') {
            UI.goBackPage();
          }
        }
      });

      window.addEventListener('DOMContentLoaded', async () => {
        await DB.load();
        UI.applyTheme();
        UI.renderSidebar();
        UI.renderCurrentPage();
        const menuTab = document.getElementById('sidebarToggleTab');
        if (menuTab) menuTab.style.display = '';
        if (menuTab && window.innerWidth <= 768) {
          menuTab.querySelector('span').textContent = '›';
          menuTab.setAttribute('aria-label', 'باز کردن منو');
          menuTab.title = 'باز کردن منو';
        }

        // مهاجرت یک‌باره داده‌های نمونه نسخه‌های پیشین به مجموعه نمونه نسخه ۲۳؛ اطلاعات واقعی حفظ می‌شوند.
        if (DB.state.sampleDataVersion !== 'MODIRA_SAMPLE_V23' && DB.state.buildings.some(b => b.isSample === true)) {
          SampleData.loadComprehensiveSample();
        }

        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.register('./service_worker.js').catch(() => {});
        }
      });
    })();
  