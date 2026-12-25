// app.js

const employeeGrid = document.getElementById('employeeGrid');
const searchInput = document.getElementById('searchInput');
const modal = document.getElementById('modal');
const modalBody = document.getElementById('modalBody');
const printModal = document.getElementById('printModal');
const selectedCountEl = document.getElementById('selectedCount');
const printScopeText = document.getElementById('printScopeText');
const generatorModal = document.getElementById('generatorModal');
const employeeSelectGroup = document.getElementById('employeeSelectGroup');

let selectedEmployees = [];
let isPrintingSelected = false;
let absenceRecordCounter = 0;

// ============ مخزن البيانات ============
const STORAGE_KEY = 'labStaff.employees.v1';
const SETTINGS_KEY = 'labStaff.settings.v1';
const LETTERHEAD_SRC = 'BG.PNG';            // ورق المستشفى العمودي
const LETTERHEAD_LANDSCAPE_SRC = 'BG2.PNG'; // ورق المستشفى الأفقي (اختياري)
const FIELD_NAMES = {
    id: 'الرقم الوظيفي', name: 'الاسم', nationalId: 'السجل المدني / الهوية', birthDate: 'تاريخ الميلاد',
    jobTitle: 'المسمى الوظيفي', mobile: 'رقم الجوال', email: 'البريد الإلكتروني', qualification: 'المؤهل العلمي',
    nationality: 'الجنسية', startDate: 'تاريخ التعيين', department: 'الإدارة'
};

function safeGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function safeSet(key, val) { try { localStorage.setItem(key, val); return true; } catch (e) { return false; } }
function safeRemove(key) { try { localStorage.removeItem(key); } catch (e) {} }

function loadEmployees() {
    const raw = safeGet(STORAGE_KEY);
    if (raw) {
        try { const list = JSON.parse(raw); if (Array.isArray(list)) return list; } catch (e) {}
    }
    return JSON.parse(JSON.stringify(DEFAULT_EMPLOYEES));
}
function isLocalData() { return !!safeGet(STORAGE_KEY); }
function persistEmployees() {
    if (!safeSet(STORAGE_KEY, JSON.stringify(employees))) showToast('تعذّر الحفظ على هذا الجهاز');
}

let employees = loadEmployees();
let SETTINGS = Object.assign({ headName: 'سعد علي سعد القرني', directorName: 'محمد بن سعيد القرني', assistantName: 'علي عبدالخالق القرني',
    // قرار التكليف برئاسة قسم المختبر (عدّل الرقم والتاريخ هنا عند الحاجة)
    headDecisionNo: '3830-48-000485', headDecisionDate: '1448/03/26هـ' },
    (() => { try { return JSON.parse(safeGet(SETTINGS_KEY) || '{}'); } catch (e) { return {}; } })());

// ============ أقسام المختبر ============
// قائمة الأقسام المستخدمة في كل النماذج الإدارية (تُحفظ ضمن الإعدادات وتُزامن)
const DEFAULT_LAB_SECTIONS = ['استقبال العينات وسحب الدم', 'الكيمياء الحيوية والهرمونات', 'الفيروسات والأمصال', 'أمراض الدم', 'بنك الدم', 'الأحياء الدقيقة والطفيليات'];
const DEPT_SELECT_IDS = ['trainingDept', 'trainerDept', 'warningDept', 'assignmentDept', 'shiftDept', 'memoDept'];
function getLabSections() {
    return (Array.isArray(SETTINGS.labSections) && SETTINGS.labSections.length) ? SETTINGS.labSections.slice() : DEFAULT_LAB_SECTIONS.slice();
}
function populateDeptSelects() {
    const list = getLabSections();
    DEPT_SELECT_IDS.forEach(id => {
        const sel = document.getElementById(id);
        if (!sel) return;
        const cur = sel.value;
        sel.innerHTML = '<option value="">-- اختر القسم --</option>' + list.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
        if (cur && list.includes(cur)) sel.value = cur;
    });
}
let sectionsDraft = [];
function openSectionsModal() {
    sectionsDraft = getLabSections();
    renderSectionsList();
    document.getElementById('sectionsModal').style.display = 'block';
}
function closeSectionsModal() { document.getElementById('sectionsModal').style.display = 'none'; }
function readSectionsInputs() {
    document.querySelectorAll('#sectionsList .sec-name').forEach((inp, i) => { sectionsDraft[i] = inp.value; });
}
function renderSectionsList() {
    const box = document.getElementById('sectionsList');
    box.innerHTML = sectionsDraft.map((s, i) => `
        <div class="sec-row">
            <span class="sec-num">${i + 1}</span>
            <input class="form-control sec-name" value="${esc(s)}" placeholder="اسم القسم">
            <button type="button" class="btn btn-light sec-btn" title="أعلى" onclick="moveSection(${i},-1)" ${i === 0 ? 'disabled' : ''}>▲</button>
            <button type="button" class="btn btn-light sec-btn" title="أسفل" onclick="moveSection(${i},1)" ${i === sectionsDraft.length - 1 ? 'disabled' : ''}>▼</button>
            <button type="button" class="btn sec-btn sec-del" title="حذف" onclick="deleteSection(${i})"><i class="fas fa-trash"></i></button>
        </div>`).join('') || '<p class="hint">لا توجد أقسام — أضف قسماً جديداً.</p>';
}
function moveSection(i, d) {
    readSectionsInputs();
    const k = i + d;
    if (k < 0 || k >= sectionsDraft.length) return;
    [sectionsDraft[i], sectionsDraft[k]] = [sectionsDraft[k], sectionsDraft[i]];
    renderSectionsList();
}
function deleteSection(i) {
    readSectionsInputs();
    if (!confirm(`حذف قسم "${sectionsDraft[i] || ''}"؟`)) return;
    sectionsDraft.splice(i, 1);
    renderSectionsList();
}
function addSection() {
    readSectionsInputs();
    const inp = document.getElementById('newSectionName');
    const name = inp.value.trim();
    if (!name) { inp.focus(); return; }
    if (sectionsDraft.map(s => s.trim()).includes(name)) { showToast('القسم موجود مسبقاً'); return; }
    sectionsDraft.push(name);
    inp.value = '';
    renderSectionsList();
}
function saveSections() {
    readSectionsInputs();
    const clean = [];
    sectionsDraft.forEach(s => { const t = String(s || '').trim(); if (t && !clean.includes(t)) clean.push(t); });
    if (!clean.length) { alert('أضف قسماً واحداً على الأقل.'); return; }
    SETTINGS.labSections = clean;
    safeSet(SETTINGS_KEY, JSON.stringify(SETTINGS));
    populateDeptSelects();
    closeSectionsModal();
    showToast('تم حفظ أقسام المختبر');
}
function resetSections() {
    if (!confirm('استعادة قائمة الأقسام الافتراضية؟')) return;
    sectionsDraft = DEFAULT_LAB_SECTIONS.slice();
    renderSectionsList();
}
document.addEventListener('DOMContentLoaded', populateDeptSelects);

function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(showToast._t); showToast._t = setTimeout(() => t.classList.remove('show'), 2200);
}
function isMissing(emp) { return !emp.mobile || !emp.birthDate || !emp.email; }
function avatarColor(name) {
    const colors = ['#2E7D32', '#1565C0', '#6A1B9A', '#E65100', '#00838F', '#AD1457', '#4E342E', '#37474F'];
    let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return colors[h % colors.length];
}
function initials(name) {
    const parts = String(name).trim().split(/\s+/);
    return (parts[0] || '').charAt(0) + ' ' + (parts[parts.length - 1] || '').replace(/^ال/, '').charAt(0);
}

function renderEmployees(data) {
    employeeGrid.innerHTML = '';
    
    if (data.length === 0) {
        employeeGrid.innerHTML = '<p style="text-align:center; width:100%; grid-column: 1 / -1; color: #666;">لا توجد نتائج مطابقة للبحث.</p>';
        return;
    }

    data.forEach(emp => {
        const isChecked = selectedEmployees.includes(emp.id);
        const card = document.createElement('div');
        card.className = `card ${isChecked ? 'selected' : ''}`;
        card.innerHTML = `
            <div class="card-checkbox">
                <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleSelect('${emp.id}', this.checked)">
            </div>
            <div class="avatar-initials" style="background:${avatarColor(emp.name)}">${esc(initials(emp.name))}</div>
            <h3>${esc(emp.name)}</h3>
            <div class="job-id"><i class="fas fa-id-badge"></i> ${emp.id}</div>
            <div class="job-title">${emp.jobTitle || 'فني مختبر'}</div>
            <div class="card-actions">
                <button class="btn-view" onclick="openModal('${emp.id}')"><i class="fas fa-eye"></i> عرض</button>
                <button class="btn-print-single" onclick="printIndividual('${emp.id}')"><i class="fas fa-print"></i> طباعة</button>
            </div>
        `;
        employeeGrid.appendChild(card);
    });
}

function toggleSelect(id, checked) {
    if (checked) {
        if (!selectedEmployees.includes(id)) selectedEmployees.push(id);
    } else {
        selectedEmployees = selectedEmployees.filter(e => e !== id);
    }
    updateSelectionUI();
    renderEmployees(getVisibleEmployees());
}

function selectAllVisible() {
    const visible = getVisibleEmployees();
    visible.forEach(emp => {
        if (!selectedEmployees.includes(emp.id)) selectedEmployees.push(emp.id);
    });
    updateSelectionUI();
    renderEmployees(visible);
}

function clearSelection() {
    selectedEmployees = [];
    updateSelectionUI();
    renderEmployees(getVisibleEmployees());
}

function updateSelectionUI() {
    selectedCountEl.textContent = selectedEmployees.length;
    const bar = document.getElementById('selectionBar');
    if (selectedEmployees.length > 0) {
        bar.classList.add('active');
    } else {
        bar.classList.remove('active');
    }
}

function getVisibleEmployees() {
    const term = searchInput.value.trim().toLowerCase();
    return employees.filter(emp => {
        if (!term) return true;
        return emp.name.toLowerCase().includes(term) ||
            String(emp.id).includes(term) ||
            (emp.nationalId && String(emp.nationalId).includes(term)) ||
            (emp.mobile && String(emp.mobile).includes(term));
    });
}

function openModal(id) {
    document.body.classList.remove('is-printing');
    const emp = employees.find(e => e.id === id);
    if (!emp) return;

    modalBody.innerHTML = `
        <h2><i class="fas fa-user-circle"></i> ${emp.name}</h2>
        <div class="info-row"><span>الرقم الوظيفي:</span> <span>${emp.id}</span></div>
        <div class="info-row"><span>السجل المدني/الهوية:</span> <span>${emp.nationalId || 'غير محدد'}</span></div>
        <div class="info-row"><span>تاريخ الميلاد:</span> <span>${emp.birthDate ? emp.birthDate + ' هـ' : 'غير محدد'}</span></div>
        <div class="info-row"><span>الجنسية:</span> <span>${emp.nationality || 'غير محدد'}</span></div>
        <div class="info-row"><span>المؤهل العلمي:</span> <span>${emp.qualification || 'غير محدد'}</span></div>
        <div class="info-row"><span>المسمى الوظيفي:</span> <span>${emp.jobTitle || 'فني مختبر'}</span></div>
        <div class="info-row"><span>الإدارة:</span> <span>${emp.department}</span></div>
        <div class="info-row"><span>البريد الإلكتروني:</span> <span>${emp.email}</span></div>
        <div class="info-row"><span>رقم الجوال:</span> <span>${emp.mobile || 'غير محدد'}</span></div>
        <div class="info-row"><span>تاريخ بداية التعيين:</span> <span>${emp.startDate}</span></div>
        <div class="info-row"><span>تاريخ التعيين الحالي:</span> <span>${emp.currentDate || 'غير محدد'}</span></div>
        ${emp.notes ? `<div class="info-row"><span>ملاحظات:</span> <span>${esc(emp.notes)}</span></div>` : ''}
        <div class="modal-actions" style="margin-top: 25px;">
            <button class="btn btn-secondary btn-block" onclick="shareIndividual('${emp.id}')"><i class="fas fa-share-alt"></i> مشاركة</button>
            <button class="btn btn-primary btn-block" onclick="printProfile('${emp.id}')"><i class="fas fa-print"></i> طباعة A4</button>
            <button class="btn btn-light btn-block" onclick="closeModal(); startEditEmployee('${emp.id}')"><i class="fas fa-pen"></i> تعديل البيانات</button>
        </div>
    `;
    modal.style.display = 'block';
}

function closeModal() { modal.style.display = 'none'; }

function openPrintModal() {
    document.body.classList.remove('is-printing');
    const scope = document.getElementById('printScope');
    scope.options[0].textContent = `الموظفون المحددون فقط (${selectedEmployees.length})`;
    scope.options[1].textContent = `جميع الموظفين (${employees.length})`;
    scope.options[0].disabled = selectedEmployees.length === 0;
    scope.value = selectedEmployees.length > 0 ? 'selected' : 'all';
    updatePrintScopeText();
    syncLetterheadOption();
    printModal.style.display = 'block';
}

function updatePrintScopeText() {
    const sel = document.getElementById('printScope').value === 'selected';
    printScopeText.textContent = sel
        ? 'سيتم طباعة الموظفين الذين حددتهم في الشاشة الرئيسية. اختر البيانات المطلوبة:'
        : 'سيتم طباعة جميع موظفي القسم. اختر البيانات المطلوبة:';
}

function setAllPrintFields(on) {
    document.querySelectorAll('.print-field').forEach(cb => { cb.checked = on; });
}

function syncLetterheadOption() {
    const sel = document.getElementById('printOrientation');
    const lhBox = document.getElementById('printLetterhead');
    if (!sel || !lhBox) return;
    const land = sel.value === 'landscape';
    const available = LH_INFO[land ? LETTERHEAD_LANDSCAPE_SRC : LETTERHEAD_SRC].ok;
    lhBox.disabled = !available;
    lhBox.checked = available;
}

function closePrintModal() { printModal.style.display = 'none'; }

function printSelectedData() {
    const checkboxes = document.querySelectorAll('.print-field:checked');
    const selectedFields = Array.from(checkboxes).map(cb => cb.value);
    
    if (selectedFields.length === 0) {
        alert('الرجاء اختيار حقل واحد على الأقل للطباعة.');
        return;
    }

    const listToPrint = document.getElementById('printScope').value === 'selected'
        ? employees.filter(emp => selectedEmployees.includes(emp.id))
        : employees.slice();
    if (listToPrint.length === 0) { alert('لا يوجد موظفون للطباعة. حدد موظفاً أو اختر "جميع الموظفين".'); return; }

    const title = document.getElementById('printTitle').value.trim() || 'قائمة بيانات فريق المختبر';
    const landscape = document.getElementById('printOrientation').value === 'landscape';
    const letterhead = document.getElementById('printLetterhead').checked;
    const ltrFields = ['email', 'mobile', 'nationalId', 'id', 'birthDate', 'startDate'];
    const txtFields = ['name', 'jobTitle', 'department', 'qualification'];
    const n = selectedFields.length + (landscape ? -3 : 0);
    const fontSize = n <= 5 ? '0.85rem' : (n <= 7 ? '0.72rem' : '0.6rem');

    let html = `
        <div class="print-area">
            <h2>${esc(title)}</h2>
            <p class="print-meta">تاريخ الطباعة: ${new Date().toLocaleDateString('ar-SA')} — العدد: ${listToPrint.length}</p>
            <table class="data-table" style="font-size:${fontSize}">
                <thead><tr><th>#</th>${selectedFields.map(f => `<th>${FIELD_NAMES[f]}</th>`).join('')}</tr></thead>
                <tbody>
                ${listToPrint.map((emp, i) => `<tr><td>${i + 1}</td>${selectedFields.map(f => {
                    const cls = (f === 'name' ? (selectedFields.length <= 5 ? 'txt nm' : 'txt') : (txtFields.includes(f) ? 'txt' : (f === 'email' ? 'ltr em' : (ltrFields.includes(f) ? 'ltr num' : ''))));
                    let val = emp[f];
                    if (f === 'department' && val) val = String(val).split(' - ').slice(-2).join(' - ');
                    return `<td class="${cls}">${esc(val) || '-'}</td>`;
                }).join('')}</tr>`).join('')}
                </tbody>
            </table>
        </div>`;

    closePrintModal();
    printDocument(html, { letterhead, landscape });
}

function exportToExcel() { exportData(employees); }

function exportSelectedToExcel() {
    if (selectedEmployees.length === 0) {
        alert('الرجاء تحديد موظف واحد على الأقل أولاً.');
        return;
    }
    const listToExport = employees.filter(emp => selectedEmployees.includes(emp.id));
    exportData(listToExport);
}

function exportData(list) {
    const checkboxes = document.querySelectorAll('.print-field:checked');
    const selectedFields = Array.from(checkboxes).map(cb => cb.value);
    
    if (selectedFields.length === 0) {
        alert('الرجاء اختيار حقل واحد على الأقل من نافذة الطباعة أولاً.');
        return;
    }

    const fieldNames = FIELD_NAMES;

    let csvContent = "\uFEFF";
    csvContent += selectedFields.map(f => fieldNames[f]).join(",") + "\n";

    list.forEach(emp => {
        const row = selectedFields.map(field => {
            let val = (emp[field] == null ? '' : emp[field]).toString();
            // الحفاظ على الأصفار في البداية (الرقم الوظيفي / الجوال) عند الفتح في Excel
            if (/^\d+$/.test(val)) return `="${val}"`;
            return `"${val.replace(/"/g, '""')}"`;
        }).join(",");
        csvContent += row + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `بيانات_الموظفين_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

searchInput.addEventListener('input', function(e) {
    renderEmployees(getVisibleEmployees());
});

function shareIndividual(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;
    
    const text = `
*بيانات الموظف:*
الاسم: ${emp.name}
الرقم الوظيفي: ${emp.id}
السجل المدني: ${emp.nationalId || 'غير محدد'}
تاريخ الميلاد: ${emp.birthDate || 'غير محدد'}
المسمى: ${emp.jobTitle || 'فني مختبر'}
الإدارة: ${emp.department}
البريد: ${emp.email}
الجوال: ${emp.mobile || 'غير محدد'}
تاريخ التعيين: ${emp.startDate}
    `;
    
    if (navigator.share) {
        navigator.share({ title: `بيانات ${emp.name}`, text: text }).catch(console.error);
    } else {
        navigator.clipboard.writeText(text).then(() => {
            alert('تم نسخ بيانات الموظف إلى الحافظة!');
        });
    }
}

function shareAll() {
    let text = `*قائمة فريق المختبر - مستشفى سبت العلايا*\n\n`;
    employees.forEach((emp, index) => {
        text += `${index + 1}. ${emp.name} - الرقم الوظيفي: ${emp.id} - السجل المدني: ${emp.nationalId || 'غير محدد'}\n`;
    });
    
    if (navigator.share) {
        navigator.share({ title: 'قائمة فريق المختبر', text: text }).catch(console.error);
    } else {
        navigator.clipboard.writeText(text).then(() => {
            alert('تم نسخ القائمة كاملة إلى الحافظة!');
        });
    }
}

function printIndividual(id) { printProfile(id); }

function printProfile(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;
    const rows = [
        ['الاسم', emp.name], ['الرقم الوظيفي', emp.id], ['السجل المدني / الهوية', emp.nationalId],
        ['تاريخ الميلاد', emp.birthDate ? emp.birthDate + ' هـ' : ''], ['الجنسية', emp.nationality],
        ['المؤهل العلمي', emp.qualification], ['المسمى الوظيفي', emp.jobTitle], ['الإدارة', emp.department],
        ['البريد الإلكتروني', emp.email], ['رقم الجوال', emp.mobile], ['تاريخ بداية التعيين', emp.startDate],
        ['تاريخ التعيين الحالي', emp.currentDate]
    ];
    const html = `
        <div class="document-area">
            <h1 class="doc-title">بطاقة بيانات موظف</h1>
            <table class="profile-table"><tbody>
                ${rows.map(r => `<tr><th>${r[0]}</th><td>${esc(r[1]) || '-'}</td></tr>`).join('')}
            </tbody></table>
            <p style="margin-top:14px;font-size:.85rem;color:#444">تاريخ الطباعة: ${new Date().toLocaleDateString('ar-SA')}</p>
        </div>`;
    closeModal();
    printDocument(html, { letterhead: true });
}

// ============ محرك الطباعة الموحّد ============
// يبني صفحات A4 حقيقية (كل صفحة عليها ورق المستشفى كصورة داخلها) ويقسّم المحتوى عليها،
// ثم يطبع الصفحات فقط. لا يعتمد على position:fixed لأن الآيفون لا يكررها بشكل صحيح.
// تحميل ورق المستشفى مسبقاً وقياس مكان الترويسة والتذييل فيه تلقائياً
// حتى يبدأ النص تحت الترويسة وينتهي قبل التذييل مهما كان التصميم.
const LH_INFO = {
    [LETTERHEAD_SRC]: { ok: false, top: 42, bottom: 30 },
    [LETTERHEAD_LANDSCAPE_SRC]: { ok: false, top: 32, bottom: 24 }
};
function analyzeLetterhead(src, pageHeightMm) {
    const img = new Image();
    img.onload = () => {
        const info = LH_INFO[src];
        info.ok = true;
        try {
            const W = 400, H = Math.round(W * img.naturalHeight / img.naturalWidth);
            const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
            const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, W, H);
            const d = ctx.getImageData(0, 0, W, H).data;
            const inked = y => { let n = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if ((d[i] + d[i + 1] + d[i + 2]) / 3 < 235) n++; } return n > W * 0.03; };
            let headEnd = 0, footStart = H;
            for (let y = 0; y < H * 0.35; y++) if (inked(y)) headEnd = y;
            for (let y = Math.ceil(H * 0.65); y < H; y++) if (inked(y)) { footStart = y; break; }
            const mm = px => px / H * pageHeightMm;
            info.top = Math.max(15, Math.round(mm(headEnd) + 6));
            info.bottom = Math.max(12, Math.round(mm(H - footStart) + 4));
        } catch (e) { /* نستخدم القيم الافتراضية */ }
        syncLetterheadOption();
    };
    img.src = src;
}
analyzeLetterhead(LETTERHEAD_SRC, 296);
analyzeLetterhead(LETTERHEAD_LANDSCAPE_SRC, 209);

// الآيفون يضيف هوامش خاصة به عند الطباعة، فنصغّر الصفحة قليلاً لتطابق الورقة
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const NO_SPLIT_TAGS = ['P', 'LI', 'TR', 'H1', 'H2', 'H3', 'H4', 'LABEL', 'SPAN', 'STRONG', 'IMG'];

function buildSheets(innerHTML, letterhead, landscape) {
    const root = document.getElementById('printRoot');
    const content = document.getElementById('printContent');
    content.innerHTML = '';
    root.className = 'measuring ' + (landscape ? 'landscape' : 'portrait');

    const lhSrc = landscape ? LETTERHEAD_LANDSCAPE_SRC : LETTERHEAD_SRC;
    const lh = LH_INFO[lhSrc];

    const tmp = document.createElement('div');
    tmp.innerHTML = innerHTML.trim();
    const src = tmp.firstElementChild;

    let pageInner, cur, placed;
    const chain = [];

    function newPage() {
        const sheet = document.createElement('div');
        sheet.className = 'sheet' + (letterhead ? ' with-lh' : ' no-lh');
        if (letterhead) {
            const bg = document.createElement('img');
            bg.className = 'sheet-bg'; bg.src = lhSrc; bg.alt = '';
            sheet.appendChild(bg);
        } else {
            const h = document.createElement('div');
            h.className = 'plain-header';
            h.textContent = 'تجمع عسير الصحي — مستشفى سبت العلايا العام — قسم المختبر وبنك الدم';
            sheet.appendChild(h);
        }
        pageInner = document.createElement('div');
        pageInner.className = 'sheet-inner';
        if (letterhead) { pageInner.style.top = lh.top + 'mm'; pageInner.style.bottom = lh.bottom + 'mm'; }
        sheet.appendChild(pageInner);
        content.appendChild(sheet);
        let p = src.cloneNode(false);
        pageInner.appendChild(p);
        chain.forEach(tpl => { const c = tpl.cloneNode(false); p.appendChild(c); p = c; });
        cur = p; placed = false;
    }
    const fits = () => pageInner.scrollHeight <= pageInner.clientHeight + 1;

    function splitTable(table) {
        const rows = Array.from(table.tBodies[0].rows);
        let shell, tb, count;
        const makeShell = () => {
            shell = table.cloneNode(false);
            if (table.tHead) shell.appendChild(table.tHead.cloneNode(true));
            tb = document.createElement('tbody');
            shell.appendChild(tb);
            cur.appendChild(shell);
            count = 0;
        };
        makeShell();
        rows.forEach(r => {
            tb.appendChild(r);
            if (!fits() && (count > 0 || placed)) {
                r.remove();
                if (count === 0) shell.remove();
                newPage(); makeShell();
                tb.appendChild(r);
            }
            count++; placed = true;
        });
    }

    function place(node) {
        if (node.nodeType === 3 && !node.textContent.trim()) { cur.appendChild(node); return; }
        cur.appendChild(node);
        if (fits()) { placed = true; return; }
        node.remove();
        if (node.nodeType === 1 && node.tagName === 'TABLE' && node.tBodies[0] && node.tBodies[0].rows.length > 1) {
            splitTable(node); return;
        }
        const keepWhole = node.nodeType === 1 && node.classList && (node.classList.contains('doc-signatures') || node.classList.contains('signature') || node.classList.contains('circ-end'));
        if (node.nodeType === 1 && node.children.length > 1 && !NO_SPLIT_TAGS.includes(node.tagName) && !keepWhole) {
            const tpl = node.cloneNode(false);
            chain.push(tpl);
            const shell = tpl.cloneNode(false);
            cur.appendChild(shell);
            cur = shell;
            Array.from(node.childNodes).forEach(place);
            chain.pop();
            cur = cur.parentNode;
            return;
        }
        if (placed) newPage();
        cur.appendChild(node);
        placed = true;
    }

    newPage();
    Array.from(src.childNodes).forEach(place);
    root.className = landscape ? 'landscape' : 'portrait';
}

function printDocument(innerHTML, opts = {}) {
    const landscape = !!opts.landscape;
    const letterhead = opts.letterhead !== false && LH_INFO[landscape ? LETTERHEAD_LANDSCAPE_SRC : LETTERHEAD_SRC].ok;

    let pageStyle = document.getElementById('dynamicPageStyle');
    if (!pageStyle) { pageStyle = document.createElement('style'); pageStyle.id = 'dynamicPageStyle'; document.head.appendChild(pageStyle); }
    pageStyle.textContent = `@media print { @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 0; } }`;

    // إغلاق أي نافذة مفتوحة حتى لا تظهر في الطباعة
    [modal, printModal, generatorModal, document.getElementById('manageModal'), document.getElementById('sectionsModal')].forEach(m => { if (m) m.style.display = 'none'; });

    buildSheets(innerHTML, letterhead, landscape);
    // النماذج الإدارية: إذا زادت عن صفحة واحدة، يُصغَّر الخط تدريجياً حتى تتسع في صفحة واحدة (بحد أدنى 82%)
    if (innerHTML.indexOf('class="document-area"') !== -1 && document.querySelectorAll('#printContent .sheet').length > 1) {
        let fitted = false;
        for (const lvl of [1, 2, 3]) {
            buildSheets(innerHTML.replace('class="document-area"', `class="document-area fit${lvl}"`), letterhead, landscape);
            if (document.querySelectorAll('#printContent .sheet').length === 1) { fitted = true; break; }
        }
        if (!fitted) buildSheets(innerHTML, letterhead, landscape);
    }
    if (IS_IOS) document.getElementById('printRoot').classList.add('ios');
    document.body.classList.add('is-printing');
    // انتظار تحميل صورة الترويسة في كل الصفحات قبل الطباعة (بعض الأجهزة تطبع قبل ظهورها)
    const imgs = Array.from(document.querySelectorAll('#printContent img'));
    const ready = imgs.map(im => (im.complete && im.naturalWidth) ? Promise.resolve() :
        new Promise(res => { im.onload = im.onerror = res; }));
    Promise.race([Promise.all(ready).then(() => Promise.all(imgs.map(im => im.decode ? im.decode().catch(() => {}) : null))),
                  new Promise(res => setTimeout(res, 2500))])
        .then(() => requestAnimationFrame(() => requestAnimationFrame(() => window.print())));
}

function openGeneratorModal() {
    document.body.classList.remove('is-printing');
    populateDeptSelects();
    const select = document.getElementById('formEmployee');
    select.innerHTML = '<option value="">-- اختر الموظف --</option>';
    employees.forEach(emp => {
        const option = document.createElement('option');
        option.value = emp.id;
        option.textContent = `${emp.name} - ${emp.id}`;
        select.appendChild(option);
    });
    
    const trainerSelect = document.getElementById('trainerSelect');
    trainerSelect.innerHTML = '<option value="">-- اختر المدرب --</option>';
    employees.forEach(emp => {
        const option = document.createElement('option');
        option.value = emp.id;
        option.textContent = `${emp.name} - ${emp.id}`;
        trainerSelect.appendChild(option);
    });
    
    const traineesContainer = document.getElementById('traineesCheckboxes');
    traineesContainer.innerHTML = '';
    employees.forEach(emp => {
        const label = document.createElement('label');
        label.className = 'trainee-checkbox';
        label.innerHTML = `
            <input type="checkbox" value="${emp.id}" data-name="${emp.name}">
            <span>${emp.name} - ${emp.id}</span>
        `;
        traineesContainer.appendChild(label);
    });
    
    document.getElementById('absenceRecords').innerHTML = '';
    absenceRecordCounter = 0;
    
    document.getElementById('formType').value = 'training';
    toggleFormFields();
    
    generatorModal.style.display = 'block';
}

function closeGeneratorModal() { generatorModal.style.display = 'none'; }

function toggleFormFields() {
    const type = document.getElementById('formType').value;
    document.getElementById('fieldTraining').style.display = (type === 'training') ? 'block' : 'none';
    document.getElementById('fieldTrainerAssignment').style.display = (type === 'trainer_assignment') ? 'block' : 'none';
    document.getElementById('fieldWarning').style.display = (type === 'warning') ? 'block' : 'none';
    document.getElementById('fieldAssignment').style.display = (type === 'assignment') ? 'block' : 'none';
    if (type === 'assignment') resetAssignmentForm();
    document.getElementById('fieldShiftCover').style.display = (type === 'shift_cover') ? 'block' : 'none';
    document.getElementById('fieldAbsence').style.display = (type === 'absence') ? 'block' : 'none';
    document.getElementById('fieldWithdrawal').style.display = (type === 'withdrawal') ? 'block' : 'none';
    document.getElementById('fieldSickLeave').style.display = (type === 'sick_leave') ? 'block' : 'none';
    document.getElementById('fieldAbsencePattern').style.display = (type === 'absence_pattern') ? 'block' : 'none';
    document.getElementById('fieldIncidentMemo').style.display = (type === 'incident_memo') ? 'block' : 'none';
    document.getElementById('fieldCircular').style.display = (type === 'circular') ? 'block' : 'none';
    
    employeeSelectGroup.style.display = (type === 'circular' || type === 'trainer_assignment') ? 'none' : 'block';
    
    document.getElementById('otherReasonGroup').style.display = 'none';
    document.getElementById('otherReason').value = '';
    document.getElementById('impactOtherGroup').style.display = 'none';
    document.getElementById('impactOther').value = '';
    
    document.getElementById('shiftDeptGroup').style.display = 'block';
    document.getElementById('shiftType').value = '';
    document.getElementById('shiftDay').value = '';
    document.getElementById('shiftDept').value = '';
    document.getElementById('shiftReason').value = '';
    document.getElementById('shiftDate').value = '';
    document.getElementById('shiftFrom').value = '';
    document.getElementById('shiftTo').value = '';
    document.getElementById('shiftNotes').value = '';
}

function toggleOtherReason() {
    const reason = document.getElementById('shiftReason').value;
    document.getElementById('otherReasonGroup').style.display = (reason === 'أخرى') ? 'block' : 'none';
}

function toggleShiftDept() {
    const shiftType = document.getElementById('shiftType').value;
    const shiftDay = document.getElementById('shiftDay').value;
    const deptGroup = document.getElementById('shiftDeptGroup');
    
    const isWeekend = (shiftDay === 'الجمعة' || shiftDay === 'السبت');
    const isEveningOrNight = (shiftType === 'مسائي' || shiftType === 'ليلي');
    
    if (isWeekend || isEveningOrNight) {
        deptGroup.style.display = 'none';
        document.getElementById('shiftDept').value = '';
    } else {
        deptGroup.style.display = 'block';
    }
}

function toggleImpactOther() {
    const impactType = document.getElementById('impactType').value;
    document.getElementById('impactOtherGroup').style.display = (impactType === 'أخرى') ? 'block' : 'none';
}

function addAbsenceRecord() {
    absenceRecordCounter++;
    const container = document.getElementById('absenceRecords');
    
    const recordDiv = document.createElement('div');
    recordDiv.className = 'absence-record-item';
    recordDiv.id = `absence-record-${absenceRecordCounter}`;
    recordDiv.innerHTML = `
        <div class="absence-record-header">
            <strong>حالة غياب رقم ${absenceRecordCounter}</strong>
            <button type="button" class="btn-remove-record" onclick="removeAbsenceRecord(${absenceRecordCounter})">
                <i class="fas fa-times"></i>
            </button>
        </div>
        <div class="absence-record-fields">
            <div class="form-group">
                <label>التاريخ:</label>
                <input type="date" class="form-control absence-date">
            </div>
            <div class="form-group">
                <label>اليوم:</label>
                <select class="form-control absence-day">
                    <option value="">-- اليوم --</option>
                    <option value="الأحد">الأحد</option>
                    <option value="الإثنين">الإثنين</option>
                    <option value="الثلاثاء">الثلاثاء</option>
                    <option value="الأربعاء">الأربعاء</option>
                    <option value="الخميس">الخميس</option>
                    <option value="الجمعة">الجمعة</option>
                    <option value="السبت">السبت</option>
                </select>
            </div>
            <div class="form-group">
                <label>الدوام المجدول:</label>
                <select class="form-control absence-schedule">
                    <option value="">-- الدوام --</option>
                    <option value="صباحي">صباحي</option>
                    <option value="مسائي">مسائي</option>
                    <option value="ليلي">ليلي</option>
                </select>
            </div>
            <div class="form-group">
                <label>نوع الغياب:</label>
                <select class="form-control absence-type">
                    <option value="">-- النوع --</option>
                    <option value="بدون عذر">بدون عذر</option>
                    <option value="بإجازة مرضية">بإجازة مرضية</option>
                    <option value="بإشعار مسبق">بإشعار مسبق</option>
                    <option value="بدون إشعار مسبق">بدون إشعار مسبق</option>
                </select>
            </div>
            <div class="form-group">
                <label>رقم الإجازة / الحالة:</label>
                <input type="text" class="form-control absence-ref" placeholder="مثال: 123456">
            </div>
        </div>
    `;
    container.appendChild(recordDiv);
}

function removeAbsenceRecord(id) {
    const record = document.getElementById(`absence-record-${id}`);
    if (record) record.remove();
}

function updateEmployeeDetails() {
    const empId = document.getElementById('formEmployee').value;
    const emp = employees.find(e => e.id === empId);
    if (emp) {
        document.getElementById('memoJobTitle').value = emp.jobTitle || 'فني مختبر';
    } else {
        document.getElementById('memoJobTitle').value = '';
    }
}

// دوال إظهار الحقول النصية الإضافية في المذكرة
function toggleMemoIncidentOther() {
    const checked = document.querySelector('.memo-incident[value="أخرى"]').checked;
    document.getElementById('memoIncidentOtherText').style.display = checked ? 'block' : 'none';
}
function toggleMemoImpactOther() {
    const checked = document.querySelector('.memo-impact[value="أثر تشغيلي آخر"]').checked;
    document.getElementById('memoImpactOtherText').style.display = checked ? 'block' : 'none';
}
function toggleMemoActionOther() {
    const checked = document.querySelector('.memo-action[value="إجراء تصحيحي آخر"]').checked;
    document.getElementById('memoActionOtherText').style.display = checked ? 'block' : 'none';
}
function toggleMemoAttachOther() {
    const checked = document.querySelector('.memo-attachment[value="مستند آخر"]').checked;
    document.getElementById('memoAttachOtherText').style.display = checked ? 'block' : 'none';
}

function formatDateTime(datetimeStr) {
    if (!datetimeStr) return '';
    const date = new Date(datetimeStr);
    const options = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' };
    return date.toLocaleString('ar-SA', options);
}

function formatDayDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T12:00:00');
    const day = d.toLocaleDateString('ar', { weekday: 'long' });
    let hijri = '';
    try {
        const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(d);
        const g = t => (p.find(x => x.type === t) || {}).value;
        hijri = ` الموافق ${g('year')}/${g('month')}/${g('day')}هـ`;
    } catch (e) {}
    return `يوم ${day} بتاريخ ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}م${hijri}`;
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return `${date.getDate()} / ${date.getMonth() + 1} / ${date.getFullYear()}م`;
}

function formatTime(timeStr) {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const h = parseInt(hours);
    const period = h >= 12 ? 'مساءً' : 'صباحاً';
    const h12 = h % 12 || 12;
    return `${h12}:${minutes} ${period}`;
}

// ===== التكليف الداخلي: المسميات وفق الهيكل التنظيمي المعتمد لقسم المختبر وبنك الدم =====
const ASSIGN_ROLES = {
    section_member: { label: 'العمل في قسم', deptWord: '', needsDept: true, duties: [
        'القيام بجميع المهام والأعمال الفنية المنوطة بالقسم وفق جدول العمل المعتمد.',
        'الالتزام بإجراءات الرقابة النوعية وتوثيق السجلات الخاصة بالقسم.',
        'إبلاغ مسؤول القسم بأي أعطال أو نقص في المحاليل أو نتائج حرجة.'] },
    section_head: { label: 'مسؤول', deptWord: 'قسم ', needsDept: true, duties: [
        'الإشراف الفني والإداري على سير العمل اليومي في القسم وتوزيع المهام على الموظفين.',
        'متابعة الرقابة النوعية الداخلية والخارجية، ومعايرة الأجهزة وصيانتها الدورية وتوثيق ذلك.',
        'متابعة مخزون المحاليل والمستهلكات وتواريخ صلاحيتها، والرفع بالاحتياج في وقته.',
        'تحديث إجراءات العمل القياسية (SOPs) الخاصة بالقسم وتطبيقها، وتدريب الموظفين وتقييم كفاءتهم.',
        'الرفع لرئيس قسم المختبر بالملاحظات والأعطال وكل ما يؤثر على الخدمة.'] },
    section_deputy: { label: 'نائب مسؤول', deptWord: 'قسم ', needsDept: true, duties: [
        'مساندة مسؤول القسم في الإشراف على سير العمل اليومي ومتابعة الرقابة النوعية والمخزون.',
        'القيام بمهام مسؤول القسم كاملة عند غيابه.',
        'المشاركة في تدريب الموظفين وتوثيق السجلات الخاصة بالقسم.'] },
    tech_supervisor: { label: 'مشرف فنيي المختبر', needsDept: false, duties: [
        'الإشراف على أخصائيي وفنيي المختبر، ومتابعة الحضور والانصراف وتوزيعهم على الأقسام والمناوبات وفق الجدول المعتمد.',
        'متابعة التزام الموظفين بالسياسات والإجراءات ومعايير الجودة وسلامة المرضى.',
        'متابعة الجرد الأسبوعي للمحاليل والمستهلكات بالتنسيق مع مسؤولي الأقسام.',
        'النيابة عن رئيس قسم المختبر عند غيابه فيما يُكلَّف به.'] },
    medical_director: { label: 'المدير الطبي للمختبر', needsDept: false, duties: [
        'الإشراف الطبي على نتائج الفحوصات واعتمادها وتفسيرها، ومتابعة النتائج الحرجة وإبلاغها.',
        'تقديم الاستشارة الطبية للأطباء والأقسام في طلب الفحوصات وتفسير نتائجها.',
        'مراجعة السياسات والإجراءات الفنية للمختبر من الناحية الطبية.',
        'الإشراف الطبي على خدمات بنك الدم ومتابعة تفاعلات نقل الدم.'] },
    quality: { label: 'منسق الجودة', needsDept: false, duties: [
        'متابعة تطبيق نظام إدارة الجودة في أقسام المختبر ومتطلبات الاعتماد.',
        'متابعة برامج الرقابة النوعية الداخلية والخارجية وتحليل نتائجها والإجراءات التصحيحية.',
        'رصد مؤشرات الأداء وأخطاء ما قبل التحليل والحوادث، ورفع التقارير الدورية.',
        'التنسيق مع إدارة الجودة وسلامة المرضى بالمستشفى.'] },
    poct: { label: 'منسق فحوصات نقاط الرعاية', needsDept: false, duties: [
        'الإشراف على أجهزة فحوصات نقاط الرعاية (أجهزة قياس السكر وغيرها) في أقسام المستشفى.',
        'متابعة الرقابة النوعية للأجهزة وتوثيقها، وصلاحية الشرائط والمحاليل.',
        'تدريب الكادر التمريضي على الاستخدام الصحيح وتقييم كفاءتهم.',
        'حصر الأجهزة ومتابعة صيانتها واستبدال المتعطل منها.'] },
    infection: { label: 'مسؤول مكافحة العدوى بالمختبر', needsDept: false, duties: [
        'متابعة تطبيق سياسات مكافحة العدوى في المختبر (نظافة الأيدي، أدوات الوقاية، التطهير).',
        'متابعة التعامل الآمن مع النفايات الطبية والعينات المعدية والانسكابات.',
        'التنسيق مع إدارة مكافحة العدوى في الإبلاغ عن الأمراض الواجب التبليغ عنها.',
        'المشاركة في الجولات والتدقيق الدوري وتوثيقه.'] },
    safety: { label: 'مسؤول السلامة والمرافق بالمختبر', needsDept: false, duties: [
        'متابعة اشتراطات السلامة في المختبر (طفايات الحريق، مخارج الطوارئ، مغسلة العين، اللوحات الإرشادية).',
        'متابعة سلامة تخزين المواد الكيميائية وتوفر صحائف بيانات السلامة (SDS).',
        'رصد ملاحظات المرافق والأعطال والرفع بها للصيانة.',
        'المشاركة في خطط الإخلاء والتدريب على الطوارئ.'] },
    training: { label: 'منسق التعليم والتدريب', needsDept: false, duties: [
        'إعداد خطة التدريب الداخلي الشهرية للمختبر وتنفيذها بالتنسيق مع مسؤولي الأقسام.',
        'متابعة توثيق محاضر التدريب وسجلات الحضور.',
        'متابعة برامج التهيئة للموظفين الجدد وتقييم الكفاءة السنوي.',
        'متابعة ساعات التعليم المستمر والتصنيف المهني للموظفين.'] }
};
const ASSIGN_EXTRA_KEYS = ['medical_director', 'quality', 'poct', 'infection', 'safety', 'training'];

function resetAssignmentForm() {
    document.getElementById('assignmentRole').value = 'section_member';
    document.getElementById('assignmentDept').value = '';
    document.getElementById('assignmentStart').value = '';
    document.getElementById('assignmentApproval').checked = true;
    document.getElementById('assignmentAck').checked = true;
    toggleAssignmentRole();
}
function toggleAssignmentRole() {
    const key = document.getElementById('assignmentRole').value;
    document.getElementById('assignmentDeptGroup').style.display = ASSIGN_ROLES[key].needsDept ? 'block' : 'none';
    const box = document.getElementById('assignmentExtras');
    box.innerHTML = ASSIGN_EXTRA_KEYS.filter(k => k !== key).map(k =>
        `<label class="trainee-checkbox"><input type="checkbox" value="${k}"><span>${ASSIGN_ROLES[k].label}</span></label>`).join('');
    // العمل في قسم: بدون اعتماد المساعد وإقرار الموظف افتراضياً (مثل الصيغة المعتمدة)، ويمكن تفعيلهما يدوياً
    const plain = key === 'section_member';
    document.getElementById('assignmentApproval').checked = !plain;
    document.getElementById('assignmentAck').checked = !plain;
}

function generateDocument() {
    const formType = document.getElementById('formType').value;
    const employeeId = document.getElementById('formEmployee').value;
    
    if (formType !== 'circular' && formType !== 'trainer_assignment' && !employeeId) {
        alert('الرجاء اختيار الموظف أولاً.');
        return;
    }
    
    const emp = employees.find(e => e.id === employeeId);
    
    let docHTML = '';
    
    if (formType === 'training') {
        // ... (كود محضر تدريب داخلي) ...
        const dept = document.getElementById('trainingDept').value;
        const device = document.getElementById('trainingDevice').value;
        const days = document.getElementById('trainingDays').value;
        if (!dept || !days) { alert('الرجاء إكمال الحقول.'); return; }
        const deptDisplay = device ? `${dept}<br><span dir="ltr" style="unicode-bidi:isolate">${device}</span>` : dept;
        docHTML = `
            <h1 class="doc-title">محضر تدريب داخلي</h1>
            <table class="doc-table">
                <thead><tr><th>الاسم</th><th>القسم / الجهاز</th><th>الرقم الوظيفي</th></tr></thead>
                <tbody><tr><td>${emp.name}</td><td>${deptDisplay}</td><td>${emp.id}</td></tr></tbody>
            </table>
            <div class="doc-body">
                <p><strong>المكرم /</strong> ${emp.name}</p>
                <p>السلام عليكم ورحمة الله وبركاته وبعد ..</p>
                <p>نظراً لحرصنا على تجويد العمل والارتقاء بمهارات الموظفين العاملين في المختبر،</p>
                <p>عليه نأمل منكم التدريب على رأس العمل في قسم <strong>${dept}</strong>${device ? ` على جهاز <strong><span dir="ltr" style="unicode-bidi:isolate">${device}</span></strong>` : ''} لمدة <strong>(${days})</strong> يوماً اعتباراً من تاريخه.</p>
            </div>
            <div class="doc-copies">
                <p><strong>نسخه للموظف</strong></p><p><strong>نسخه لادارة التدريب</strong></p><p><strong>نسخه بملف الموظف</strong></p><p><strong>نسخه بملف التدريب بالمختبر</strong></p>
            </div>
            <div class="doc-signatures">
                <div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div></div>
            </div>
        `;
    } else if (formType === 'trainer_assignment') {
        // ... (كود تكليف بتدريب داخلي) ...
        const trainerId = document.getElementById('trainerSelect').value;
        const dept = document.getElementById('trainerDept').value;
        const tasks = document.getElementById('trainerTasks').value;
        const startDate = document.getElementById('trainerStartDate').value;
        const endDate = document.getElementById('trainerEndDate').value;
        if (!trainerId || !dept || !tasks || !startDate || !endDate) { alert('الرجاء إكمال الحقول.'); return; }
        const trainer = employees.find(e => e.id === trainerId);
        const traineeCheckboxes = document.querySelectorAll('#traineesCheckboxes input[type="checkbox"]:checked');
        if (traineeCheckboxes.length === 0) { alert('الرجاء اختيار متدرب.'); return; }
        const trainees = Array.from(traineeCheckboxes).map(cb => ({ id: cb.value, name: cb.getAttribute('data-name') }));
        const formattedStart = formatDate(startDate);
        const formattedEnd = formatDate(endDate);
        let traineesTable = `<table class="doc-table"><thead><tr><th>#</th><th>اسم المتدرب</th><th>الرقم الوظيفي</th></tr></thead><tbody>`;
        trainees.forEach((t, i) => { traineesTable += `<tr><td>${i + 1}</td><td>${t.name}</td><td>${t.id}</td></tr>`; });
        traineesTable += `</tbody></table>`;
        docHTML = `
            <h1 class="doc-title">تكليف بتدريب داخلي</h1>
            <table class="doc-table"><thead><tr><th>اسم المدرب</th><th>الرقم الوظيفي</th><th>القسم</th></tr></thead><tbody><tr><td>${trainer.name}</td><td>${trainer.id}</td><td>${dept}</td></tr></tbody></table>
            <div class="doc-body">
                <p><strong>المكرم /</strong> ${trainer.name}</p>
                <p>السلام عليكم ورحمة الله وبركاته وبعد ..</p>
                <p>نظراً لحرصنا على رفع كفاءة الموظفين وتطوير مهاراتهم في قسم المختبر، وبناءً على الصلاحيات الممنوحة لنا، تم تكليفكم بتدريب الزملاء الموضح أسماؤهم أدناه على <strong>(${tasks})</strong> في قسم <strong>${dept}</strong> على رأس العمل، وذلك من تاريخ <strong>${formattedStart}</strong> إلى تاريخ <strong>${formattedEnd}</strong>.</p>
            </div>
            <p style="font-weight: 700; margin: 15px 0;">المتدربون:</p>
            ${traineesTable}
            <div class="doc-body"><p>عليه نأمل منكم الالتزام بتدريبهم وإفادتنا بتقرير عن مستوى تقدمهم في نهاية فترة التدريب، شاكرين لكم تعاونكم وحرصكم.</p></div>
            <div class="doc-copies"><p><strong>نسخه للمدرب</strong></p><p><strong>نسخه للمتدربين</strong></p><p><strong>نسخه بملف التدريب بالمختبر</strong></p><p><strong>نسخه بملف الموظفين</strong></p></div>
            <div class="doc-signatures"><div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div></div></div>
        `;
    } else if (formType === 'warning') {
        // ... (كود الإنذار) ...
        const dept = document.getElementById('warningDept').value;
        const points = document.getElementById('warningPoints').value;
        if (!dept || !points) { alert('الرجاء إكمال الحقول.'); return; }
        const pointsList = points.split('\n').filter(p => p.trim() !== '').map(p => `<li>${p}</li>`).join('');
        docHTML = `
            <h1 class="doc-title">إنذار داخلي</h1>
            <table class="doc-table"><thead><tr><th>الاسم</th><th>القسم</th><th>الرقم الوظيفي</th></tr></thead><tbody><tr><td>${emp.name}</td><td>${dept}</td><td>${emp.id}</td></tr></tbody></table>
            <div class="doc-body">
                <p><strong>المكرم /</strong> ${emp.name}</p>
                <p>السلام عليكم ورحمة الله وبركاته وبعد ..</p>
                <p>نظراً لما لوحظ من تقصير في مهام العمل الموكلة إليكم في قسم <strong>${dept}</strong>، حيث لم يتم القيام بما يلي:</p>
                <ol>${pointsList}</ol>
                <p>عليه نوجه هذا الانذار اليكم لمعالجة التقصير الحاصل فوراً وعدم تكراره مستقبلاً.</p>
            </div>
            <div class="doc-copies"><p><strong>نسخه للموظف</strong></p><p><strong>نسخه لاداره المتابعه</strong></p><p><strong>نسخه بملف الموظف</strong></p><p><strong>نسخه بملف الانذارات والجزاءات بالمختبر</strong></p></div>
            <div class="doc-signatures"><div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div></div></div>
        `;
    } else if (formType === 'assignment') {
        // تكليف داخلي وفق الهيكل التنظيمي المعتمد
        const roleKey = document.getElementById('assignmentRole').value;
        const role = ASSIGN_ROLES[roleKey];
        const dept = document.getElementById('assignmentDept').value;
        if (role.needsDept && !dept) { alert('الرجاء اختيار القسم.'); return; }
        const extras = Array.from(document.querySelectorAll('#assignmentExtras input:checked')).map(c => c.value).filter(k => k !== roleKey);
        const startVal = document.getElementById('assignmentStart').value;
        const startTxt = startVal ? `اعتباراً من تاريخ <strong>${formatDate(startVal)}</strong>` : 'اعتباراً من تاريخه';
        const withApproval = document.getElementById('assignmentApproval').checked;
        const withAck = document.getElementById('assignmentAck').checked;
        if (roleKey === 'section_member' && extras.length === 0) {
            // العمل في قسم: الصيغة المعتمدة للتكليف بالعمل في قسم
            const startPlain = startVal ? `اعتباراً من تاريخ <strong>${formatDate(startVal)}</strong>` : 'اعتباراً من تاريخه';
            docHTML = `
            <h1 class="doc-title">قرار تكليف داخلي</h1>
            <table class="doc-table"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>القسم المكلَّف به</th></tr></thead><tbody><tr><td>${esc(emp.name)}</td><td>${esc(emp.id)}</td><td>${esc(dept)}</td></tr></tbody></table>
            <div class="doc-body">
                <p><strong>المكرم /</strong> ${esc(emp.name)} &nbsp;&nbsp;&nbsp;&nbsp; <strong>المحترم</strong></p>
                <p>السلام عليكم ورحمة الله وبركاته، وبعد:</p>
                <p>فإن رئيس قسم المختبر بمستشفى سبت العلاية العام، وبناءً على الصلاحيات المخولة له بموجب قرار التكليف برئاسة قسم المختبر رقم <strong>(<span dir="ltr" style="unicode-bidi:isolate">${SETTINGS.headDecisionNo}</span>)</strong> وتاريخ <strong>${SETTINGS.headDecisionDate}</strong>، ونظراً لما تقتضيه مصلحة العمل، ولما نعهده فيكم من كفاءة وحرص،</p>
                <p><strong>فقد تقرر ما يلي:</strong></p>
                <ol>
                    <li>تكليفكم بالعمل في قسم <strong>${esc(dept)}</strong> بالمختبر، ${startPlain} وحتى إشعار آخر.</li>
                    <li>تتولون جميع المهام والأعمال المنوطة بالقسم، مع الالتزام بالسياسات والإجراءات المعتمدة ومعايير الجودة وسلامة المرضى.</li>
                    <li>لا يترتب على هذا التكليف أي ميزة مالية أو إدارية إلا ما يقره النظام.</li>
                </ol>
                <p>متمنين لكم التوفيق والسداد.</p>
            </div>
            <div class="doc-copies"><p><strong>نسخة للموظف</strong></p><p><strong>نسخة بملف الموظف بالمختبر</strong></p><p><strong>نسخة بملف التكاليف بالمختبر</strong></p><p><strong>نسخة لإدارة الحفظ والأرشيف</strong></p></div>
            <div class="doc-signatures">
                <div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div><p style="margin-top: 10px;">التوقيع: ....................</p></div>
                ${withApproval ? `<div class="signature"><p>يُعتمد،<br>المساعد للخدمات الطبية المساندة</p><div class="line">${SETTINGS.assistantName || ''}</div><p style="margin-top: 10px;">التوقيع: ....................</p></div>` : ''}
            </div>
            ${withAck ? `<div style="margin-top:10px;border:1px dashed #000;padding:5px 10px;font-size:.85rem;break-inside:avoid"><strong>إقرار الموظف:</strong> أقر بأنني اطلعت على هذا التكليف واستلمت نسخة منه، وألتزم بما ورد فيه.<div style="display:flex;justify-content:space-between;margin-top:10px"><span>الاسم: ${esc(emp.name)}</span><span>التوقيع: ....................</span><span>التاريخ: ..../..../........</span></div></div>` : ''}`;
            closeGeneratorModal();
            printDocument(`<div class="document-area">${docHTML}</div>`, { letterhead: true });
            return;
        }
        const titleOf = k => ASSIGN_ROLES[k].needsDept ? `${ASSIGN_ROLES[k].label} ${ASSIGN_ROLES[k].deptWord}${dept}` : ASSIGN_ROLES[k].label;
        const allKeys = [roleKey].concat(extras);
        const titles = allKeys.map(titleOf);
        const titlesTxt = titles.length > 1 ? titles.slice(0, -1).join('، ') + ' و' + titles[titles.length - 1] : titles[0];
        const dutyBlocks = allKeys.map(k => {
            const items = ASSIGN_ROLES[k].duties.slice(0, allKeys.length > 1 ? 3 : 99).map(d => `<li>${d}</li>`).join('');
            return allKeys.length > 1 ? `<p style="margin:6px 0 2px"><strong>مهام ${titleOf(k)}:</strong></p><ul style="margin-top:0">${items}</ul>` : `<ul style="margin-top:0">${items}</ul>`;
        }).join('');
        docHTML = `<div class="doc-compact${allKeys.length > 1 ? ' multi' : ''}">
            <h1 class="doc-title">قرار تكليف داخلي</h1>
            <table class="doc-table"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>المسمى الوظيفي</th><th>التكليف</th></tr></thead><tbody><tr><td>${esc(emp.name)}</td><td>${esc(emp.id)}</td><td>${esc(emp.jobTitle || '')}</td><td>${titles.join('<br>')}</td></tr></tbody></table>
            <div class="doc-body">
                <p><strong>المكرم /</strong> ${esc(emp.name)} &nbsp;&nbsp;&nbsp;&nbsp; <strong>المحترم</strong></p>
                <p>السلام عليكم ورحمة الله وبركاته، وبعد:</p>
                <p>فإن رئيس قسم المختبر وبنك الدم بمستشفى سبت العلاية العام، وبناءً على الصلاحيات المخولة له بموجب قرار التكليف برئاسة قسم المختبر رقم <strong>(<span dir="ltr" style="unicode-bidi:isolate">${SETTINGS.headDecisionNo}</span>)</strong> وتاريخ <strong>${SETTINGS.headDecisionDate}</strong>، وتطبيقاً للهيكل التنظيمي المعتمد لقسم المختبر وبنك الدم، ونظراً لما تقتضيه مصلحة العمل، ولما نعهده فيكم من كفاءة وحرص،</p>
                <p><strong>فقد تقرر ما يلي:</strong></p>
                <ol>
                    <li>تكليفكم بمهام <strong>${titlesTxt}</strong> بالمختبر، ${startTxt} وحتى إشعار آخر.</li>
                    <li>تتولون المهام التالية:${dutyBlocks}</li>
                    <li>الالتزام بالسياسات والإجراءات المعتمدة ومعايير الجودة وسلامة المرضى، والرفع لرئيس قسم المختبر بما يستجد.</li>
                    <li>لا يترتب على هذا التكليف أي ميزة مالية أو إدارية إلا ما يقره النظام.</li>
                </ol>
                <p>متمنين لكم التوفيق والسداد.</p>
            </div>
            <div class="doc-copies"><p><strong>نسخة للموظف</strong></p><p><strong>نسخة بملف الموظف بالمختبر</strong></p><p><strong>نسخة بملف الهيكل التنظيمي والتكاليف بالمختبر</strong></p><p><strong>نسخة لشؤون الموظفين</strong></p></div>
            <div class="doc-signatures">
                <div class="signature"><p>رئيس قسم المختبر وبنك الدم</p><div class="line">${SETTINGS.headName}</div><p style="margin-top: 10px;">التوقيع: ....................</p></div>
                ${withApproval ? `<div class="signature"><p>يُعتمد،<br>المساعد للخدمات الطبية المساندة</p><div class="line">${SETTINGS.assistantName || ''}</div><p style="margin-top: 10px;">التوقيع: ....................</p></div>` : ''}
            </div>
            ${withAck ? `<div style="margin-top:10px;border:1px dashed #000;padding:5px 10px;font-size:.85rem;break-inside:avoid"><strong>إقرار الموظف:</strong> أقر بأنني اطلعت على هذا التكليف واستلمت نسخة منه، وألتزم بما ورد فيه.<div style="display:flex;justify-content:space-between;margin-top:10px"><span>الاسم: ${esc(emp.name)}</span><span>التوقيع: ....................</span><span>التاريخ: ..../..../........</span></div></div>` : ''}
        </div>`;
    } else if (formType === 'shift_cover') {
        // ... (كود تغطية المناوبة) ...
        const shiftType = document.getElementById('shiftType').value;
        const shiftDay = document.getElementById('shiftDay').value;
        const dept = document.getElementById('shiftDept').value;
        const reason = document.getElementById('shiftReason').value;
        const otherReason = document.getElementById('otherReason').value;
        const date = document.getElementById('shiftDate').value;
        const from = document.getElementById('shiftFrom').value;
        const to = document.getElementById('shiftTo').value;
        const notes = document.getElementById('shiftNotes').value;
        if (!shiftType || !shiftDay || !reason || !date || !from || !to) { alert('الرجاء إكمال الحقول.'); return; }
        const isWeekend = (shiftDay === 'الجمعة' || shiftDay === 'السبت');
        const isEveningOrNight = (shiftType === 'مسائي' || shiftType === 'ليلي');
        let deptDisplay = ''; let deptStatement = '';
        if (isWeekend || isEveningOrNight) {
            deptDisplay = (isWeekend && shiftType === 'صباحي') ? `مناوبة صباحية (ويكند)` : `مناوبة ${shiftType}`;
            deptStatement = `بقسم المختبر`;
        } else {
            if (!dept) { alert('الرجاء اختيار القسم.'); return; }
            deptDisplay = dept; deptStatement = `في قسم ${dept}`;
        }
        const reasonDisplay = (reason === 'أخرى') ? otherReason : reason;
        const formattedDate = formatDate(date);
        const formattedFrom = formatTime(from);
        const formattedTo = formatTime(to);
        const notesSection = notes ? `<p><strong>ملاحظات إضافية:</strong> ${notes}</p>` : '';
        docHTML = `
            <h1 class="doc-title">تكليف بتغطية مناوبة</h1>
            <table class="doc-table"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>القسم</th></tr></thead><tbody><tr><td>${emp.name}</td><td>${emp.id}</td><td>${deptDisplay}</td></tr></tbody></table>
            <div class="doc-body">
                <p><strong>المكرم /</strong> ${emp.name}</p>
                <p>السلام عليكم ورحمة الله وبركاته،</p>
                <p>نظراً لوجود عجز طارئ في مناوبة <strong>(${shiftType})</strong> ${deptStatement}، بسبب <strong>(${reasonDisplay})</strong>، وحرصاً على استمرارية تقديم الخدمة للمرضى وعدم تعطّل العمل،</p>
                <p>عليه، تم تكليفكم بتغطية المناوبة المذكورة يوم <strong>(${shiftDay})</strong> بتاريخ <strong>${formattedDate}</strong> من الساعة <strong>(${formattedFrom})</strong> إلى الساعة <strong>(${formattedTo})</strong>، وتشمل التغطية جميع مهام القسم المعتادة خلال فترة المناوبة.</p>
                ${notesSection}
                <p>وتُحتسب لكم هذه المناوبة وفق الأنظمة والتعليمات المتبعة، شاكرين لكم تعاونكم وحرصكم.</p>
            </div>
            <div class="doc-copies"><p><strong>نسخه للموظف</strong></p><p><strong>نسخه بملف الموظف بالمختبر</strong></p><p><strong>نسخه بملف التكاليف بالمختبر</strong></p><p><strong>نسخه لادارة الحفظ والإرشيف</strong></p></div>
            <div class="doc-signatures"><div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div><p style="margin-top: 10px;">التوقيع: ....................</p></div></div>
        `;
    } else if (formType === 'absence') {
        // ... (كود الغياب) ...
        const datetime = document.getElementById('absenceDateTime').value;
        const notes = document.getElementById('absenceNotes').value;
        if (!datetime) { alert('الرجاء إدخال التاريخ.'); return; }
        const [absD, absT] = datetime.split('T');
        const absDay = formatDayDate(absD), absTime = formatTime(absT || '');
        const notesSection = notes ? `<p><strong>ملاحظات:</strong> ${notes}</p>` : '';
        docHTML = `
            <h1 class="doc-title">خطاب غياب عن العمل</h1>
            <p style="text-align:center; font-size:1rem; margin-bottom:15px;"><strong>إلى:</strong> إدارة مراقبة انتظام الموارد البشرية</p>
            <table class="doc-table"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>القسم</th></tr></thead><tbody><tr><td>${emp.name}</td><td>${emp.id}</td><td>قسم المختبر</td></tr></tbody></table>
            <div class="doc-body">
                <p><strong>الموضوع:</strong> غياب عن العمل ${absDay}</p>
                <p>السلام عليكم ورحمة الله وبركاته وبعد ..</p>
                <p>نفيدكم بأن الموظف الموضح بياناته أعلاه قد تغيب عن العمل <strong>${absDay}</strong> في فترة عمله المجدولة التي تبدأ الساعة <strong>${absTime}</strong>، دون إشعار مسبق أو عذر مقبول، مما ترتب عليه نقص مفاجئ في القوى العاملة خلال فترة العمل.</p>
                <p>وقد استدعى ذلك إعادة توزيع الموظفين الموجودين وتغطية مهام الموظف المذكور، الأمر الذي أثر على التوزيع التشغيلي للمختبر وأوجد إرباكاً في خطة العمل المعتمدة، وحمّل بقية الفريق مهام إضافية لتغطية النقص لضمان استمرارية العمل وعدم تأثر الخدمة المقدمة للمرضى والمراجعين.</p>
                ${notesSection}
                <p>عليه نأمل من إدارتكم اتخاذ الإجراءات النظامية اللازمة حيال هذا الغياب وفقاً للوائح والأنظمة المعمول بها.</p>
            </div>
            <div class="doc-copies"><p><strong>نسخه للموظف</strong></p><p><strong>نسخه لادارة مراقبة انتظام الموارد البشرية</strong></p><p><strong>نسخه بملف الموظف</strong></p><p><strong>نسخه بملف المختبر</strong></p></div>
            <div class="doc-signatures"><div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div></div></div>
        `;
    } else if (formType === 'withdrawal') {
        // خطاب انسحاب عن العمل
        const date = document.getElementById('withdrawalDate').value;
        const from = document.getElementById('withdrawalFrom').value;
        const to = document.getElementById('withdrawalTo').value;
        const notes = document.getElementById('withdrawalNotes').value;
        if (!date || !from || !to) { alert('الرجاء إدخال التاريخ ووقت الانسحاب ونهاية الدوام.'); return; }
        const dayDate = formatDayDate(date);
        const fFrom = formatTime(from), fTo = formatTime(to);
        const notesSection = notes ? `<p><strong>ملاحظات:</strong> ${notes}</p>` : '';
        docHTML = `
            <h1 class="doc-title">خطاب انسحاب عن العمل</h1>
            <p style="text-align:center; font-size:1rem; margin-bottom:15px;"><strong>إلى:</strong> إدارة مراقبة انتظام الموارد البشرية</p>
            <table class="doc-table"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>القسم</th></tr></thead><tbody><tr><td>${emp.name}</td><td>${emp.id}</td><td>قسم المختبر</td></tr></tbody></table>
            <div class="doc-body">
                <p><strong>الموضوع:</strong> انسحاب من العمل ${dayDate}</p>
                <p>السلام عليكم ورحمة الله وبركاته، وبعد:</p>
                <p>نفيدكم بأن الموظف الموضحة بياناته أعلاه قد انسحب من العمل ${dayDate}، وذلك من الساعة <strong>(${fFrom})</strong> حتى الساعة <strong>(${fTo})</strong> خلال فترة عمله المجدولة، دون إذن مسبق أو عذر مقبول.</p>
                <p>وقد ترتب على ذلك نقص مفاجئ في القوى العاملة، استدعى إعادة توزيع الموظفين المتواجدين وتكليفهم بتغطية مهامه، مما أربك خطة العمل المعتمدة وحمّل بقية الفريق أعباءً إضافية لضمان استمرارية الخدمة المقدمة للمرضى والمراجعين.</p>
                ${notesSection}
                <p>عليه، نأمل من إدارتكم الموقرة اتخاذ الإجراءات النظامية اللازمة حيال هذا الانسحاب وفقاً للوائح والأنظمة المعمول بها.</p>
            </div>
            <div class="doc-copies"><p><strong>نسخة للموظف</strong></p><p><strong>نسخة لإدارة مراقبة انتظام الموارد البشرية</strong></p><p><strong>نسخة بملف الموظف</strong></p><p><strong>نسخة بملف المختبر</strong></p></div>
            <div class="doc-signatures"><div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div><p style="margin-top: 10px;">التوقيع: ....................</p></div></div>
        `;
    } else if (formType === 'sick_leave') {
        // خطاب غياب مع إجازة مرضية تحتاج للتحقق
        const date = document.getElementById('sickLeaveDate').value;
        const notes = document.getElementById('sickLeaveNotes').value;
        if (!date) { alert('الرجاء إدخال تاريخ الغياب.'); return; }
        const dayDate = formatDayDate(date);
        const notesSection = notes ? `<p><strong>ملاحظات:</strong> ${notes}</p>` : '';
        docHTML = `
            <h1 class="doc-title">طلب التحقق من إجازة مرضية</h1>
            <p style="text-align:center; font-size:1rem; margin-bottom:15px;"><strong>إلى:</strong> إدارة مراقبة انتظام الموارد البشرية</p>
            <table class="doc-table"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>القسم</th></tr></thead><tbody><tr><td>${emp.name}</td><td>${emp.id}</td><td>قسم المختبر</td></tr></tbody></table>
            <div class="doc-body">
                <p><strong>الموضوع:</strong> غياب عن العمل مع إجازة مرضية تحتاج إلى التحقق</p>
                <p>السلام عليكم ورحمة الله وبركاته، وبعد:</p>
                <p>نفيدكم بأن الموظف الموضحة بياناته أعلاه تغيّب عن العمل ${dayDate} خلال فترة عمله المجدولة، وقدّم إجازة مرضية عن مدة غيابه، ونظراً لحاجة هذه الإجازة إلى التحقق من صحتها، فإننا نرفعها لإدارتكم للتحقق منها لدى الجهة الصحية المُصدِرة لها.</p>
                <p>علماً بأن هذا الغياب تسبّب في نقص مفاجئ في القوى العاملة، استدعى إعادة توزيع الموظفين المتواجدين وتكليفهم بتغطية مهامه، حرصاً على استمرارية الخدمة المقدمة للمرضى والمراجعين.</p>
                ${notesSection}
                <p>عليه، نأمل من إدارتكم الموقرة التحقق من الإجازة المرضية وإفادتنا بالنتيجة، واتخاذ الإجراءات النظامية اللازمة وفقاً للوائح والأنظمة المعمول بها.</p>
            </div>
            <div class="doc-copies"><p><strong>نسخة للموظف</strong></p><p><strong>نسخة لإدارة مراقبة انتظام الموارد البشرية</strong></p><p><strong>نسخة بملف الموظف</strong></p><p><strong>نسخة بملف المختبر</strong></p></div>
            <div class="doc-signatures"><div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div><p style="margin-top: 10px;">التوقيع: ....................</p></div></div>
        `;
    } else if (formType === 'absence_pattern') {
        // ... (كود نمط الغياب) ...
        const patternType = document.getElementById('patternType').value;
        const unreportedCount = document.getElementById('unreportedCount').value;
        const reassignedCount = document.getElementById('reassignedCount').value;
        const impactType = document.getElementById('impactType').value;
        const impactOther = document.getElementById('impactOther').value;
        if (!patternType || !unreportedCount || !reassignedCount || !impactType) { alert('الرجاء إكمال الحقول.'); return; }
        const impactDisplay = (impactType === 'أخرى') ? impactOther : impactType;
        const absenceItems = document.querySelectorAll('.absence-record-item');
        if (absenceItems.length === 0) { alert('الرجاء إضافة حالة غياب.'); return; }
        let absenceTable = `<table class="doc-table" style="font-size: 0.85rem;"><thead><tr><th>#</th><th>التاريخ</th><th>اليوم</th><th>الدوام المجدول</th><th>نوع الغياب</th><th>رقم الإجازة / الحالة</th></tr></thead><tbody>`;
        absenceItems.forEach((item, index) => {
            const date = item.querySelector('.absence-date').value;
            const day = item.querySelector('.absence-day').value;
            const schedule = item.querySelector('.absence-schedule').value;
            const type = item.querySelector('.absence-type').value;
            const ref = item.querySelector('.absence-ref').value;
            absenceTable += `<tr><td>${index + 1}</td><td>${formatDate(date) || '-'}</td><td>${day || '-'}</td><td>${schedule || '-'}</td><td>${type || '-'}</td><td>${ref || '-'}</td></tr>`;
        });
        absenceTable += `</tbody></table>`;
        docHTML = `
            <h1 class="doc-title">طلب دراسة نمط غياب موظف</h1>
            <p style="text-align:center; font-size:1rem; margin-bottom:15px;"><strong>إلى:</strong> إدارة مراقبة انتظام الموارد البشرية</p>
            <table class="doc-table"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>القسم</th></tr></thead><tbody><tr><td>${emp.name}</td><td>${emp.id}</td><td>قسم المختبر</td></tr></tbody></table>
            <div class="doc-body"><p>السلام عليكم ورحمة الله وبركاته، وبعد..</p><p>نفيدكم بأن الموظف الموضح بياناته أعلاه قد تغيّب عن العمل في التواريخ التالية:</p></div>
            ${absenceTable}
            <div class="doc-body">
                <p>وقد لوحظ أن الغياب يتكرر <strong>(${patternType})</strong>، ولم يُبلغ عنه مسبقًا في <strong>(${unreportedCount})</strong> من الحالات. وترتب عليه نقص في القوى العاملة وإعادة توزيع المهام على <strong>(${reassignedCount})</strong> موظفين، مع أثر على <strong>(${impactDisplay})</strong>.</p>
                <p>عليه نأمل من إدارتكم دراسة نمط الغياب، والتحقق من الإجازات المرضية لدى الجهات المصدرة، وإحالة الحالة للجنة الطبية إن لزم، واتخاذ الإجراءات النظامية وفق اللوائح المعمول بها.</p>
            </div>
            <div class="doc-copies"><p><strong>نسخه للموظف</strong></p><p><strong>نسخه لادارة مراقبة انتظام الموارد البشرية</strong></p><p><strong>نسخه بملف الموظف</strong></p><p><strong>نسخه بملف المختبر</strong></p></div>
            <div class="doc-signatures"><div class="signature"><p>رئيس قسم المختبر</p><div class="line">${SETTINGS.headName}</div></div></div>
        `;
    } else if (formType === 'incident_memo') {
        // كود مذكرة واقعة وطلب اتخاذ اللازم
        const jobTitle = document.getElementById('memoJobTitle').value;
        const dept = document.getElementById('memoDept').value;
        const shift = document.getElementById('memoShift').value;
        
        if (!dept || !shift) {
            alert('الرجاء اختيار القسم والمناوبة.');
            return;
        }

        // جمع موضوع الواقعة
        const incidents = Array.from(document.querySelectorAll('.memo-incident:checked')).map(cb => {
            if(cb.value === 'أخرى') {
                return document.getElementById('memoIncidentOtherText').value;
            }
            return cb.value;
        });
        if (incidents.length === 0) {
            alert('الرجاء اختيار موضوع الواقعة.');
            return;
        }
        let incidentsList = incidents.map(i => `<li>${i}</li>`).join('');

        // التكليف والتوجيه
        const wasAssigned = document.getElementById('memoWasAssigned').value;
        const wasDirected = document.getElementById('memoWasDirected').value;
        const directionDetails = document.getElementById('memoDirectionDetails').value;

        // الأثر
        const impacts = Array.from(document.querySelectorAll('.memo-impact:checked')).map(cb => {
            if(cb.value === 'أثر تشغيلي آخر') {
                return document.getElementById('memoImpactOtherText').value;
            }
            return cb.value;
        });
        let impactsList = impacts.length > 0 ? impacts.map(i => `<li>${i}</li>`).join('') : '<li>لا يوجد أثر بعد التحقق</li>';
        const impactDetails = document.getElementById('memoImpactDetails').value;

        // الإجراء
        const actions = Array.from(document.querySelectorAll('.memo-action:checked')).map(cb => {
            if(cb.value === 'إجراء تصحيحي آخر') {
                return document.getElementById('memoActionOtherText').value;
            }
            return cb.value;
        });
        let actionsList = actions.length > 0 ? actions.map(a => `<li>${a}</li>`).join('') : '';
        const actionDetails = document.getElementById('memoActionDetails').value;

        // المرفقات
        const attachments = Array.from(document.querySelectorAll('.memo-attachment:checked')).map(cb => {
            if(cb.value === 'مستند آخر') {
                return document.getElementById('memoAttachOtherText').value;
            }
            return cb.value;
        });
        let attachmentsList = attachments.length > 0 ? attachments.map(a => `<li>${a}</li>`).join('') : '';

        const today = new Date();
        const formattedDate = `${today.getDate()} / ${today.getMonth() + 1} / ${today.getFullYear()}م`;

        docHTML = `
            <h1 class="doc-title">مذكرة واقعة وطلب اتخاذ اللازم</h1>
            
            <div style="display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 1rem;">
                <p><strong>التاريخ:</strong> ${formattedDate}</p>
            </div>

            <table class="doc-table" style="margin-bottom: 20px;">
                <tbody>
                    <tr><th style="width: 30%;">اسم الموظف المعني</th><td style="text-align: right; padding-right: 15px;">${emp.name}</td></tr>
                    <tr><th>المسمى الوظيفي</th><td style="text-align: right; padding-right: 15px;">${jobTitle}</td></tr>
                    <tr><th>القسم/الوحدة</th><td style="text-align: right; padding-right: 15px;">${dept}</td></tr>
                    <tr><th>المناوبة</th><td style="text-align: right; padding-right: 15px;">${shift}</td></tr>
                </tbody>
            </table>

            <div class="doc-body">
                <h3 style="color: #000; border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 10px;">أولاً: موضوع الواقعة</h3>
                <ul style="margin-right: 20px; margin-bottom: 15px;">${incidentsList}</ul>

                <h3 style="color: #000; border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 10px;">ثانياً: التكليف والتوجيه</h3>
                <p><strong>هل كان الموظف مكلفًا بالمهمة وفق جدول العمل/التكليف؟</strong> (${wasAssigned})</p>
                <p><strong>هل تم توجيه الموظف أو تنبيهه أثناء الواقعة؟</strong> (${wasDirected})</p>
                ${directionDetails ? `<p><strong>الإجراء/التوجيه:</strong> ${directionDetails}</p>` : ''}

                <h3 style="color: #000; border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 10px;">ثالثاً: الأثر الناتج أو المحتمل</h3>
                <ul style="margin-right: 20px; margin-bottom: 15px;">${impactsList}</ul>
                ${impactDetails ? `<p><strong>تفاصيل الأثر:</strong> ${impactDetails}</p>` : ''}

                <h3 style="color: #000; border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 10px;">رابعاً: الإجراء المتخذ</h3>
                ${actionsList ? `<ul style="margin-right: 20px; margin-bottom: 15px;">${actionsList}</ul>` : '<p>لم يتم اتخاذ إجراء بعد.</p>'}
                ${actionDetails ? `<p><strong>تفاصيل الإجراء:</strong> ${actionDetails}</p>` : ''}

                <h3 style="color: #000; border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 10px;">خامساً: المرفقات/المستندات المؤيدة</h3>
                ${attachmentsList ? `<ul style="margin-right: 20px; margin-bottom: 15px;">${attachmentsList}</ul>` : '<p>لا توجد مرفقات.</p>'}

                <p style="margin-top: 20px; text-align: justify;">أرفع لسعادتكم هذه المذكرة لتوثيق الواقعة والتحقق من ملابساتها ومدى الالتزام بالمهام والتكليفات والإجراءات المعتمدة، والتوجيه بما ترونه مناسبًا، وفي حال ثبوت وجود تقصير أو مخالفة، إحالة الموضوع للجهة المختصة لاتخاذ الإجراء النظامي وتحديد المسؤولية عما ترتب على الواقعة، وفق ما يثبت بالتحقيق والمستندات ذات العلاقة.</p>
                <p style="margin-top: 15px;">وتفضلوا بقبول خالص التحية والتقدير،،،</p>
            </div>

            <div class="doc-signatures" style="justify-content: flex-start; margin-top: 40px;">
                <div class="signature" style="text-align: right;">
                    <p><strong>رئيس قسم المختبر</strong></p>
                    <div class="line" style="border-top: none; margin-top: 10px;">${SETTINGS.headName}</div>
                    <p style="margin-top: 5px;">التوقيع: ....................</p>
                </div>
            </div>
        `;
    } else if (formType === 'circular') {
        // تعميم داخلي (التصميم المعتمد)
        const subject = document.getElementById('circularSubject').value.trim();
        const body = document.getElementById('circularBody').value;
        if (!subject || !body.trim()) { alert('الرجاء إكمال الحقول.'); return; }
        const today = new Date();
        let formattedDate;
        try { formattedDate = today.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }) + 'م'; }
        catch (e) { formattedDate = `${today.getDate()} / ${today.getMonth() + 1} / ${today.getFullYear()}م`; }
        const lines = body.split('\n').map(l => l.trim()).filter(l => l !== '');
        const hasClosing = lines.length && /^شاكرين|^وتفضلوا|^مع خالص/.test(lines[lines.length - 1]);
        const closing = hasClosing ? lines.pop() : 'شاكرين لكم تعاونكم وحرصكم الدائم على سلامة المرضى وجودة العمل.';
        const formattedBody = lines.map(t => {
            if (/^[0-9٠-٩]+[\.\-\)]/.test(t)) return `<p class="circ-item">${esc(t)}</p>`;
            if (/^[\-\•\*]/.test(t)) return `<p class="circ-item sub">${esc(t)}</p>`;
            return `<p class="circ-par">${esc(t)}</p>`;
        }).join('');
        docHTML = `<div class="circ">
            <p class="circ-date">التاريخ: ${formattedDate}</p>
            <h1 class="circ-title">تعميم داخلي</h1>
            <p class="circ-subject">بشأن: ${esc(subject)}</p>
            <p class="circ-to">إلى: جميع منسوبي قسم المختبر وبنك الدم — المحترمين</p>
            <p class="circ-greet">السلام عليكم ورحمة الله وبركاته، وبعد:</p>
            ${formattedBody}
            <p class="circ-close">${esc(closing)}</p>
            <div class="circ-end"><div class="circ-sign"><p>رئيس قسم المختبر وبنك الدم</p><p class="nm">${esc(SETTINGS.headName)}</p><p>التوقيع: ....................</p></div>
            <div class="circ-copies"><p>نسخة للمساعد للخدمات الطبية المساندة — مع التحية</p><p>نسخة لمشرف فنيي المختبر للمتابعة</p><p>نسخة بملف التعاميم بالمختبر</p></div></div>
        </div>`;
    }
    
    closeGeneratorModal();
    printDocument(`<div class="document-area">${docHTML}</div>`, { letterhead: true });
}

window.onclick = function(event) {
    if (event.target == modal) closeModal();
    if (event.target == printModal) closePrintModal();
    if (event.target == generatorModal) closeGeneratorModal();
    if (event.target == document.getElementById('manageModal')) closeManageModal();
    if (event.target == document.getElementById('sectionsModal')) closeSectionsModal();
}

// ============ إدارة الموظفين ============
const EF_FIELDS = ['id', 'name', 'nationalId', 'birthDate', 'mobile', 'email', 'jobTitle', 'qualification', 'nationality', 'startDate', 'currentDate', 'department', 'notes'];
const DEFAULT_DEPARTMENT = 'تجمع عسير الصحي - نطاق بيشة - مستشفى سبت العلايا العام - إدارة الخدمات الطبية المساندة - قسم المختبر';

function openManageModal() {
    updateDataStatus();
    document.getElementById('set_headName').value = SETTINGS.headName;
    document.getElementById('set_directorName').value = SETTINGS.directorName;
    document.getElementById('set_assistantName').value = SETTINGS.assistantName || '';
    switchManageTab('list');
    document.getElementById('manageModal').style.display = 'block';
}
function closeManageModal() { document.getElementById('manageModal').style.display = 'none'; }

function switchManageTab(tab) {
    document.querySelectorAll('.manage-tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.manage-pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + tab));
    if (tab === 'list') renderManageList();
    if (tab === 'form' && !document.getElementById('ef_originalId').value && !document.getElementById('ef_name').value) startAddEmployee(true);
}

function updateDataStatus() {}

function renderManageList() {
    const term = (document.getElementById('manageSearch').value || '').trim();
    const list = employees.filter(e => !term || e.name.includes(term) || String(e.id).includes(term) || String(e.nationalId || '').includes(term));
    document.getElementById('manageList').innerHTML = list.map(e => `
        <div class="manage-row">
            <div class="mr-info">
                <div class="mr-name">${esc(e.name)}${isMissing(e) ? '<span class="missing-badge">ناقص</span>' : ''}</div>
                <div class="mr-sub">${esc(e.id)} — ${esc(e.jobTitle || '')} — ${esc(e.mobile || 'بدون جوال')}</div>
            </div>
            <div class="mr-actions">
                <button class="mr-edit" onclick="startEditEmployee('${esc(e.id)}')"><i class="fas fa-pen"></i> تعديل</button>
                <button class="mr-del" onclick="deleteEmployee('${esc(e.id)}')"><i class="fas fa-trash"></i> حذف</button>
            </div>
        </div>`).join('') || '<p class="hint">لا توجد نتائج.</p>';
}

function fillEmpForm(emp) {
    EF_FIELDS.forEach(f => { document.getElementById('ef_' + f).value = emp[f] || ''; });
}

function startAddEmployee(silent) {
    document.getElementById('ef_originalId').value = '';
    fillEmpForm({ nationality: 'سعودي', jobTitle: 'فني مختبر', department: DEFAULT_DEPARTMENT });
    document.getElementById('formModeText').textContent = 'إضافة موظف جديد';
    if (!silent) switchManageTab('form');
}

function startEditEmployee(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;
    if (document.getElementById('manageModal').style.display !== 'block') openManageModal();
    document.getElementById('ef_originalId').value = emp.id;
    fillEmpForm(emp);
    document.getElementById('formModeText').textContent = 'تعديل بيانات: ' + emp.name;
    switchManageTab('form');
}

function normalizeMobile(m) {
    let d = String(m || '').replace(/[^\d]/g, '');
    if (d.startsWith('00966')) d = d.slice(5);
    if (d.startsWith('966')) d = d.slice(3);
    if (d.length === 9 && d.startsWith('5')) d = '0' + d;
    return d;
}
function toEnglishDigits(v) {
    return String(v || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
}
function normalizeHijri(v) {
    v = toEnglishDigits(v).trim();
    const m = v.match(/^(\d{1,4})\s*[\/\-\.]\s*(\d{1,2})\s*[\/\-\.]\s*(\d{1,4})$/);
    if (!m) return v;
    let [a, b, c] = [m[1], m[2], m[3]];
    if (a.length === 4) return `${a}/${b.padStart(2, '0')}/${c.padStart(2, '0')}`;
    if (c.length === 4) return `${c}/${b.padStart(2, '0')}/${a.padStart(2, '0')}`;
    return v;
}

function saveEmployee(ev) {
    ev.preventDefault();
    const originalId = document.getElementById('ef_originalId').value;
    const data = {};
    EF_FIELDS.forEach(f => { data[f] = document.getElementById('ef_' + f).value.trim(); });
    data.id = toEnglishDigits(data.id);
    data.nationalId = toEnglishDigits(data.nationalId);
    data.mobile = normalizeMobile(toEnglishDigits(data.mobile));
    data.birthDate = normalizeHijri(data.birthDate);

    if (!data.name || !data.id) { alert('الاسم والرقم الوظيفي مطلوبان.'); return; }
    if (data.nationalId && !/^[12]\d{9}$/.test(data.nationalId)) {
        if (!confirm('رقم السجل/الإقامة لا يبدو صحيحاً (10 أرقام يبدأ بـ 1 أو 2). حفظ على أي حال؟')) return;
    }
    if (data.mobile && !/^05\d{8}$/.test(data.mobile)) {
        if (!confirm('رقم الجوال لا يبدو صحيحاً (05XXXXXXXX). حفظ على أي حال؟')) return;
    }
    const dup = employees.find(e => e.id === data.id && e.id !== originalId);
    if (dup) { alert('الرقم الوظيفي مستخدم لموظف آخر: ' + dup.name); return; }
    const dupEmail = data.email && employees.find(e => e.email && e.email.toLowerCase() === data.email.toLowerCase() && e.id !== originalId);
    if (dupEmail && !confirm('هذا الإيميل مسجل أيضاً للموظف: ' + dupEmail.name + '\nحفظ على أي حال؟')) return;

    if (originalId) {
        const idx = employees.findIndex(e => e.id === originalId);
        employees[idx] = Object.assign({}, employees[idx], data);
        selectedEmployees = selectedEmployees.map(s => s === originalId ? data.id : s);
        showToast('تم حفظ التعديلات');
    } else {
        employees.push(data);
        showToast('تمت إضافة الموظف');
    }
    persistEmployees();
    updateDataStatus();
    renderEmployees(getVisibleEmployees());
    document.getElementById('ef_originalId').value = '';
    document.getElementById('ef_name').value = '';
    switchManageTab('list');
}

function deleteEmployee(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;
    if (!confirm('حذف الموظف: ' + emp.name + '؟')) return;
    employees = employees.filter(e => e.id !== id);
    selectedEmployees = selectedEmployees.filter(s => s !== id);
    persistEmployees();
    updateDataStatus();
    updateSelectionUI();
    renderEmployees(getVisibleEmployees());
    renderManageList();
    showToast('تم الحذف');
}

function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function downloadDataJs() {
    const header = `// data.js — البيانات الافتراضية للموظفين (آخر تحديث: ${new Date().toLocaleDateString('ar-SA')} - ${new Date().toISOString().slice(0, 10)})\n` +
        `// ملاحظة: التعديلات من داخل التطبيق تُحفظ على الجهاز. لتعميمها على كل الأجهزة\n` +
        `// استخدم (إدارة الموظفين ← أدوات ← تنزيل data.js) وارفع الملف هنا بدل هذا الملف.\n`;
    downloadFile('data.js', header + 'const DEFAULT_EMPLOYEES = ' + JSON.stringify(employees, null, 4) + ';\n', 'text/javascript;charset=utf-8');
    showToast('تم تنزيل data.js — ارفعه على GitHub');
}

function exportBackup() {
    const payload = { app: 'staff-folder', exportedAt: new Date().toISOString(), settings: SETTINGS, employees };
    downloadFile(`نسخة_احتياطية_الموظفين_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
}

function importBackup(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const data = JSON.parse(reader.result);
            const list = Array.isArray(data) ? data : data.employees;
            if (!Array.isArray(list) || !list.every(e => e && e.id && e.name)) throw new Error('bad');
            if (!confirm(`استبدال البيانات الحالية بـ ${list.length} موظف من النسخة الاحتياطية؟`)) return;
            employees = list;
            if (data.settings) { SETTINGS = Object.assign(SETTINGS, data.settings); safeSet(SETTINGS_KEY, JSON.stringify(SETTINGS)); }
            selectedEmployees = [];
            persistEmployees(); updateDataStatus(); updateSelectionUI();
            renderEmployees(getVisibleEmployees()); renderManageList();
            showToast('تم استيراد النسخة الاحتياطية');
        } catch (e) { alert('الملف غير صالح.'); }
        finally { input.value = ''; }
    };
    reader.readAsText(file);
}

function saveSettings() {
    SETTINGS.headName = document.getElementById('set_headName').value.trim() || SETTINGS.headName;
    SETTINGS.directorName = document.getElementById('set_directorName').value.trim() || SETTINGS.directorName;
    SETTINGS.assistantName = document.getElementById('set_assistantName').value.trim() || SETTINGS.assistantName;
    safeSet(SETTINGS_KEY, JSON.stringify(SETTINGS));
    showToast('تم حفظ الإعدادات');
}

function resetToDefault() {
    if (!confirm('سيتم حذف كل التعديلات المحفوظة على هذا الجهاز والرجوع لبيانات data.js. متأكد؟')) return;
    safeRemove(STORAGE_KEY);
    employees = loadEmployees();
    selectedEmployees = [];
    updateDataStatus(); updateSelectionUI();
    renderEmployees(getVisibleEmployees()); renderManageList();
    showToast('تمت الاستعادة');
}

renderEmployees(getVisibleEmployees());
updateSelectionUI();
