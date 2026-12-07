(() => {
  const STORAGE_KEY = "focuslog_state_v1";
  const PASSCODE_KEY = "focuslog_passcode_v1";
  const API_ENDPOINT = "/api/state";

  const makeId = () =>
    (typeof crypto !== "undefined" && crypto.randomUUID)
      ? crypto.randomUUID()
      : "id_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);

  const nowIso = () => new Date().toISOString();

  function createInitialState() {
    const p1 = makeId();
    const p2 = makeId();
    const p3 = makeId();
    const p4 = makeId();

    return {
      selectedProjectId: p1,
      statusFilter: "all",
      logFilter: "all",
      dismissedAlertCount: 0,
      autoLogOnComplete: true,
      projects: [
        {
          id: p1,
          name: "โปรเจค Rockfish",
          status: "active",
          goal: "สรุปขอบเขตงานหลักและทำให้ชิ้นแรกใช้งานได้ใน 14 วัน",
          notes: "",
          steps: [
            { id: makeId(), text: "เขียนสรุปว่า Rockfish ต้องทำอะไรได้บ้างในเวอร์ชันแรก (3 ข้อหลัก)", done: false },
            { id: makeId(), text: "วางโครงสร้างไฟล์หรือขั้นตอนการทำงานเบื้องต้น", done: false },
            { id: makeId(), text: "ลงมือทำฟีเจอร์ที่สำคัญที่สุด 1 อย่างให้เสร็จก่อน", done: false }
          ],
          logs: [
            {
              id: makeId(),
              type: "progress",
              text: "ตั้งโปรเจค Rockfish เป็นตัวโฟกัสหลักรอบแรกเพื่อลดอาการความคิดตีกัน",
              createdAt: nowIso()
            }
          ]
        },
        {
          id: p2,
          name: "โปรเจค Bot Trade",
          status: "parking",
          goal: "ออกแบบเงื่อนไขเทรดและทดสอบย้อนหลัง (Backtest) ให้ชัดเจนก่อนรันจริง",
          notes: "",
          steps: [
            { id: makeId(), text: "กำหนดตลาด คู่เทรด และเงื่อนไขเข้าออกให้เป็นกฎชัดเจน", done: false },
            { id: makeId(), text: "เตรียมข้อมูลย้อนหลังสำหรับ Backtest", done: false },
            { id: makeId(), text: "รันทดสอบบนกระดาษหรือ Demo account อย่างน้อย 1 สัปดาห์", done: false }
          ],
          logs: []
        },
        {
          id: p3,
          name: "โปรเจค Shopee Affiliate",
          status: "parking",
          goal: "คัดสินค้าที่ขายง่ายและลงคอนเทนต์ปักตะกร้าชุดแรก 10 ชิ้น",
          notes: "เชื่อมกับโปรเจคคลิปละครสั้นได้ โดยหยิบสินค้ามาเป็นพร็อพในคลิป",
          steps: [
            { id: makeId(), text: "เลือกหมวดสินค้าที่ถนัด 1 หมวดและคัดสินค้า 10 ตัว", done: false },
            { id: makeId(), text: "สร้างลิงก์ Affiliate และจดรายการไว้เป็นชุด", done: false },
            { id: makeId(), text: "โพสต์คอนเทนต์พร้อมติดตะกร้าชิ้นแรก", done: false }
          ],
          logs: []
        },
        {
          id: p4,
          name: "โปรเจคทำคลิปละครสั้น",
          status: "parking",
          goal: "เขียนบทสั้น 60 วินาทีและถ่ายทำตอนแรกให้จบใน 1 วัน",
          notes: "ใช้เป็นงานสลับโหมดพักสมองจากงานเขียนโค้ดได้",
          steps: [
            { id: makeId(), text: "คิดพล็อตหักมุมสั้นๆ 3 ไอเดีย (ความยาวไม่เกิน 1 นาที)", done: false },
            { id: makeId(), text: "เลือก 1 ไอเดียมาเขียนบทพูดและลำดับภาพ", done: false },
            { id: makeId(), text: "ถ่ายทำและตัดต่อคลิปแรกแบบไม่ต้องสมบูรณ์แบบ 100%", done: false }
          ],
          logs: []
        }
      ],
      inbox: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.projects)) return createInitialState();
      return {
        selectedProjectId: parsed.selectedProjectId || (parsed.projects[0] ? parsed.projects[0].id : null),
        statusFilter: parsed.statusFilter || "all",
        logFilter: parsed.logFilter || "all",
        dismissedAlertCount: parsed.dismissedAlertCount || 0,
        autoLogOnComplete: parsed.autoLogOnComplete !== false,
        projects: parsed.projects,
        inbox: Array.isArray(parsed.inbox) ? parsed.inbox : []
      };
    } catch {
      return createInitialState();
    }
  }

  let state = loadState();
  let selectedLogType = "progress";
  let toastTimer = null;
  let saveIndicatorTimer = null;
  let cloudEnabled = false;
  let cloudPasscode = (() => {
    try {
      return localStorage.getItem(PASSCODE_KEY) || "";
    } catch {
      return "";
    }
  })();
  let cloudSyncTimer = null;
  let isSyncing = false;

  // DOM refs
  const els = {
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    statusFilter: document.getElementById("statusFilter"),
    syncStatus: document.getElementById("syncStatus"),
    lockBtn: document.getElementById("lockBtn"),
    exportBtn: document.getElementById("exportBtn"),
    importInput: document.getElementById("importInput"),
    newProjectBtn: document.getElementById("newProjectBtn"),

    setupBanner: document.getElementById("setupBanner"),
    setupBannerText: document.getElementById("setupBannerText"),
    focusAlert: document.getElementById("focusAlert"),
    focusAlertText: document.getElementById("focusAlertText"),
    dismissAlertBtn: document.getElementById("dismissAlertBtn"),

    authGate: document.getElementById("authGate"),
    authForm: document.getElementById("authForm"),
    authPasscodeInput: document.getElementById("authPasscodeInput"),
    authError: document.getElementById("authError"),
    authSubmitBtn: document.getElementById("authSubmitBtn"),

    activeCount: document.getElementById("activeCount"),
    parkingCount: document.getElementById("parkingCount"),
    doneCount: document.getElementById("doneCount"),
    doneSection: document.getElementById("doneSection"),
    activeProjectList: document.getElementById("activeProjectList"),
    parkingProjectList: document.getElementById("parkingProjectList"),
    doneProjectList: document.getElementById("doneProjectList"),

    inboxCount: document.getElementById("inboxCount"),
    inboxForm: document.getElementById("inboxForm"),
    inboxText: document.getElementById("inboxText"),
    inboxProjectSelect: document.getElementById("inboxProjectSelect"),
    inboxList: document.getElementById("inboxList"),

    emptyWorkspace: document.getElementById("emptyWorkspace"),
    projectView: document.getElementById("projectView"),
    projectTitle: document.getElementById("projectTitle"),
    projectStatusToggle: document.getElementById("projectStatusToggle"),
    deleteProjectBtn: document.getElementById("deleteProjectBtn"),
    projectGoalInput: document.getElementById("projectGoalInput"),
    progressSummaryText: document.getElementById("progressSummaryText"),
    progressPercent: document.getElementById("progressPercent"),
    progressTrack: document.getElementById("progressTrack"),
    progressFill: document.getElementById("progressFill"),

    nextActionText: document.getElementById("nextActionText"),
    completeNextActionBtn: document.getElementById("completeNextActionBtn"),

    autoLogToggle: document.getElementById("autoLogToggle"),
    addStepForm: document.getElementById("addStepForm"),
    newStepInput: document.getElementById("newStepInput"),
    stepList: document.getElementById("stepList"),
    emptyStepsHint: document.getElementById("emptyStepsHint"),

    logFilter: document.getElementById("logFilter"),
    addLogForm: document.getElementById("addLogForm"),
    newLogInput: document.getElementById("newLogInput"),
    logTypePicker: document.getElementById("logTypePicker"),
    logList: document.getElementById("logList"),
    emptyLogsHint: document.getElementById("emptyLogsHint"),

    projectNotesInput: document.getElementById("projectNotesInput"),
    saveIndicator: document.getElementById("saveIndicator"),

    newProjectDialog: document.getElementById("newProjectDialog"),
    newProjectForm: document.getElementById("newProjectForm"),
    dialogProjectName: document.getElementById("dialogProjectName"),
    dialogProjectGoal: document.getElementById("dialogProjectGoal"),
    dialogProjectStatus: document.getElementById("dialogProjectStatus"),
    closeDialogBtn: document.getElementById("closeDialogBtn"),
    cancelDialogBtn: document.getElementById("cancelDialogBtn"),

    toast: document.getElementById("toast")
  };

  function setSyncStatus(text, tone = "muted") {
    if (!els.syncStatus) return;
    els.syncStatus.textContent = text;
    els.syncStatus.classList.toggle("is-synced", tone === "synced");
    els.syncStatus.classList.toggle("is-error", tone === "error");
  }

  function persistLocalOnly() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast("ไม่สามารถบันทึกข้อมูลในเบราว์เซอร์ได้");
    }
  }

  async function pushStateToCloud() {
    if (!cloudEnabled || !cloudPasscode) return;
    isSyncing = true;
    setSyncStatus("กำลังซิงค์...");
    try {
      const res = await fetch(API_ENDPOINT, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-focuslog-passcode": cloudPasscode
        },
        body: JSON.stringify(state)
      });
      if (res.status === 401) {
        cloudEnabled = false;
        showAuthGate(true);
        return;
      }
      if (!res.ok) throw new Error("Sync failed");
      const data = await res.json();
      if (data && data.updatedAt) {
        state.updatedAt = data.updatedAt;
        persistLocalOnly();
      }
      setSyncStatus("ซิงค์คลาวด์แล้ว", "synced");
    } catch {
      setSyncStatus("ซิงค์ไม่สำเร็จ (เก็บในเครื่องไว้แล้ว)", "error");
    } finally {
      isSyncing = false;
    }
  }

  function scheduleCloudSync() {
    if (!cloudEnabled) return;
    setSyncStatus("รอซิงค์...");
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(() => {
      cloudSyncTimer = null;
      pushStateToCloud();
    }, 450);
  }

  function saveState() {
    state.updatedAt = nowIso();
    persistLocalOnly();
    scheduleCloudSync();
  }

  function applyLoadedState(parsed) {
    state = {
      selectedProjectId: parsed.selectedProjectId || (parsed.projects[0] ? parsed.projects[0].id : null),
      statusFilter: parsed.statusFilter || "all",
      logFilter: parsed.logFilter || "all",
      dismissedAlertCount: parsed.dismissedAlertCount || 0,
      autoLogOnComplete: parsed.autoLogOnComplete !== false,
      projects: parsed.projects,
      inbox: Array.isArray(parsed.inbox) ? parsed.inbox : [],
      updatedAt: parsed.updatedAt || nowIso()
    };
    persistLocalOnly();
    render();
  }

  function showAuthGate(showError = false) {
    els.authGate.hidden = false;
    els.authError.hidden = !showError;
    els.authPasscodeInput.value = "";
    els.authPasscodeInput.focus();
  }

  function hideAuthGate() {
    els.authGate.hidden = true;
    els.authError.hidden = true;
  }

  async function initCloudSync(passcodeToTry = cloudPasscode, fromUserSubmit = false) {
    if (window.location.protocol === "file:") {
      setSyncStatus("โหมดออฟไลน์ในเครื่อง");
      return;
    }

    try {
      const headers = {};
      if (passcodeToTry) headers["x-focuslog-passcode"] = passcodeToTry;

      const res = await fetch(API_ENDPOINT, {
        method: "GET",
        headers,
        cache: "no-store"
      });

      if (res.status === 404) {
        setSyncStatus("บันทึกในเครื่อง");
        return;
      }

      if (res.status === 503) {
        let info = {};
        try {
          info = await res.json();
        } catch {
          info = {};
        }
        els.setupBanner.hidden = false;
        els.setupBannerText.textContent = info.reason === "missing_passcode"
          ? "เชื่อมต่อ Upstash Redis แล้ว เหลือเพิ่ม Environment Variable ชื่อ APP_PASSCODE ใน Vercel แล้ว Redeploy เพื่อเปิดซิงค์คลาวด์"
          : "ยังไม่ได้เชื่อมต่อ Upstash Redis ใน Vercel Storage ตอนนี้กำลังบันทึกข้อมูลในเครื่องชั่วคราว";
        setSyncStatus("รอตั้งค่าคลาวด์");
        return;
      }

      if (res.status === 401) {
        cloudEnabled = false;
        els.lockBtn.hidden = true;
        showAuthGate(fromUserSubmit);
        return;
      }

      if (!res.ok) {
        setSyncStatus("เชื่อมต่อคลาวด์ไม่ได้", "error");
        return;
      }

      const data = await res.json();
      cloudEnabled = true;
      cloudPasscode = passcodeToTry;
      try {
        localStorage.setItem(PASSCODE_KEY, cloudPasscode);
      } catch {
        // Ignore storage write errors
      }

      hideAuthGate();
      els.setupBanner.hidden = true;
      els.lockBtn.hidden = false;
      els.saveIndicator.textContent = "ซิงค์อัตโนมัติขึ้นคลาวด์";

      if (data && data.state && Array.isArray(data.state.projects)) {
        applyLoadedState(data.state);
        setSyncStatus("ซิงค์คลาวด์แล้ว", "synced");
      } else {
        await pushStateToCloud();
      }
    } catch {
      setSyncStatus("บันทึกในเครื่อง");
    }
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2400);
  }

  function formatThaiDateTime(iso) {
    try {
      const date = new Date(iso);
      return new Intl.DateTimeFormat("th-TH", {
        day: "numeric",
        month: "short",
        year: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      }).format(date);
    } catch {
      return "";
    }
  }

  function logKindLabel(type) {
    if (type === "blocker") return "ติดปัญหา";
    if (type === "idea") return "ไอเดีย";
    return "ความคืบหน้า";
  }

  function getSelectedProject() {
    return state.projects.find((p) => p.id === state.selectedProjectId) || null;
  }

  function closeMobileSidebar() {
    els.sidebar.classList.remove("is-open");
    els.sidebarBackdrop.hidden = true;
    els.mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  function openMobileSidebar() {
    els.sidebar.classList.add("is-open");
    els.sidebarBackdrop.hidden = false;
    els.mobileMenuBtn.setAttribute("aria-expanded", "true");
  }

  function renderFocusAlert() {
    const activeCount = state.projects.filter((p) => p.status === "active").length;
    if (activeCount > 2 && state.dismissedAlertCount !== activeCount) {
      els.focusAlertText.textContent =
        `ตอนนี้คุณเปิดโปรเจคกำลังทำพร้อมกัน ${activeCount} โปรเจค แนะนำโฟกัสไม่เกิน 1 ถึง 2 โปรเจค และพักตัวอื่นไว้ก่อนเพื่อไม่ให้ความคิดตีกัน`;
      els.focusAlert.hidden = false;
    } else {
      els.focusAlert.hidden = true;
    }
  }

  function renderProjectListItem(project) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "project-item-btn";
    if (project.id === state.selectedProjectId) btn.classList.add("is-selected");
    if (project.status === "parking") btn.classList.add("is-parking");

    const doneSteps = project.steps.filter((s) => s.done).length;
    const totalSteps = project.steps.length;
    const nextStep = project.steps.find((s) => !s.done);

    const top = document.createElement("div");
    top.className = "project-item-top";

    const name = document.createElement("span");
    name.className = "project-item-name";
    name.textContent = project.name;

    const ratio = document.createElement("span");
    ratio.className = "project-item-ratio";
    ratio.textContent = `${doneSteps}/${totalSteps}`;

    top.append(name, ratio);

    const next = document.createElement("span");
    next.className = "project-item-next";
    next.textContent = nextStep
      ? `ถัดไป: ${nextStep.text}`
      : totalSteps > 0
        ? "ทำครบทุกขั้นตอนแล้ว"
        : "ยังไม่ได้ตั้งขั้นตอน";

    btn.append(top, next);
    btn.addEventListener("click", () => {
      state.selectedProjectId = project.id;
      saveState();
      render();
      closeMobileSidebar();
    });

    li.appendChild(btn);
    return li;
  }

  function renderSidebar() {
    const filter = state.statusFilter;
    const activeProjects = state.projects.filter((p) => p.status === "active");
    const parkingProjects = state.projects.filter((p) => p.status === "parking");
    const doneProjects = state.projects.filter((p) => p.status === "done");

    els.activeCount.textContent = String(activeProjects.length);
    els.parkingCount.textContent = String(parkingProjects.length);
    els.doneCount.textContent = String(doneProjects.length);

    els.activeProjectList.innerHTML = "";
    els.parkingProjectList.innerHTML = "";
    els.doneProjectList.innerHTML = "";

    const activeSection = els.activeProjectList.closest(".sidebar-section");
    const parkingSection = els.parkingProjectList.closest(".sidebar-section");

    activeSection.hidden = filter === "parking";
    parkingSection.hidden = filter === "active";
    els.doneSection.hidden = doneProjects.length === 0 || filter !== "all";

    activeProjects.forEach((p) => els.activeProjectList.appendChild(renderProjectListItem(p)));
    parkingProjects.forEach((p) => els.parkingProjectList.appendChild(renderProjectListItem(p)));
    doneProjects.forEach((p) => els.doneProjectList.appendChild(renderProjectListItem(p)));

    // Update top filter active state
    els.statusFilter.querySelectorAll(".segmented-item").forEach((item) => {
      const isActive = item.dataset.filter === filter;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });

    renderInbox();
  }

  function renderInbox() {
    const prevValue = els.inboxProjectSelect.value;
    els.inboxProjectSelect.innerHTML = "";

    const generalOpt = document.createElement("option");
    generalOpt.value = "";
    generalOpt.textContent = "ไอเดียทั่วไป";
    els.inboxProjectSelect.appendChild(generalOpt);

    state.projects.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      els.inboxProjectSelect.appendChild(opt);
    });

    if (prevValue && [...els.inboxProjectSelect.options].some((o) => o.value === prevValue)) {
      els.inboxProjectSelect.value = prevValue;
    }

    els.inboxCount.textContent = String(state.inbox.length);
    els.inboxList.innerHTML = "";

    state.inbox.forEach((item) => {
      const li = document.createElement("li");
      li.className = "inbox-item";

      const textEl = document.createElement("div");
      textEl.className = "inbox-item-text";
      textEl.textContent = item.text;

      const meta = document.createElement("div");
      meta.className = "inbox-item-meta";

      const targetProj = state.projects.find((p) => p.id === item.projectId);
      const label = document.createElement("span");
      label.textContent = targetProj ? targetProj.name : "ทั่วไป";

      const actions = document.createElement("div");
      actions.className = "inbox-item-actions";

      const promoteBtn = document.createElement("button");
      promoteBtn.type = "button";
      promoteBtn.className = "text-action";
      promoteBtn.textContent = "ย้ายเป็นงาน";
      promoteBtn.addEventListener("click", () => {
        const dest = targetProj || getSelectedProject();
        if (!dest) return;
        dest.steps.push({ id: makeId(), text: item.text, done: false });
        state.inbox = state.inbox.filter((x) => x.id !== item.id);
        state.selectedProjectId = dest.id;
        saveState();
        render();
        showToast(`ย้ายไปยัง "${dest.name}" แล้ว`);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "text-action danger-text";
      delBtn.textContent = "ลบ";
      delBtn.addEventListener("click", () => {
        state.inbox = state.inbox.filter((x) => x.id !== item.id);
        saveState();
        renderInbox();
      });

      actions.append(promoteBtn, delBtn);
      meta.append(label, actions);
      li.append(textEl, meta);
      els.inboxList.appendChild(li);
    });
  }

  function renderProjectDetail() {
    const project = getSelectedProject();
    if (!project) {
      els.emptyWorkspace.hidden = false;
      els.projectView.hidden = true;
      return;
    }

    els.emptyWorkspace.hidden = true;
    els.projectView.hidden = false;

    if (document.activeElement !== els.projectTitle) {
      els.projectTitle.textContent = project.name;
    }
    if (document.activeElement !== els.projectGoalInput) {
      els.projectGoalInput.value = project.goal || "";
    }
    if (document.activeElement !== els.projectNotesInput) {
      els.projectNotesInput.value = project.notes || "";
    }

    els.autoLogToggle.checked = state.autoLogOnComplete;

    // Status toggle
    els.projectStatusToggle.querySelectorAll(".segmented-item").forEach((btn) => {
      const isCurrent = btn.dataset.status === project.status;
      btn.classList.toggle("is-active", isCurrent);
      btn.setAttribute("aria-checked", String(isCurrent));
    });

    // Progress bar
    const total = project.steps.length;
    const done = project.steps.filter((s) => s.done).length;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);
    els.progressSummaryText.textContent = `เสร็จแล้ว ${done} จาก ${total} ขั้นตอน`;
    els.progressPercent.textContent = `${pct}%`;
    els.progressTrack.setAttribute("aria-valuenow", String(pct));
    els.progressFill.style.width = `${pct}%`;

    // Next immediate action
    const nextStep = project.steps.find((s) => !s.done);
    if (nextStep) {
      els.nextActionText.textContent = nextStep.text;
      els.completeNextActionBtn.hidden = false;
      els.completeNextActionBtn.dataset.stepId = nextStep.id;
    } else if (total > 0) {
      els.nextActionText.textContent = "เยี่ยมมาก ทำครบทุกขั้นตอนที่วางไว้แล้ว เพิ่มก้าวต่อไปได้เลย";
      els.completeNextActionBtn.hidden = true;
    } else {
      els.nextActionText.textContent = "เพิ่มขั้นตอนแรกด้านล่างเพื่อเริ่มลงมือ";
      els.completeNextActionBtn.hidden = true;
    }

    renderSteps(project);
    renderLogs(project);
  }

  function toggleStepDone(project, step) {
    step.done = !step.done;
    if (step.done && state.autoLogOnComplete) {
      project.logs.unshift({
        id: makeId(),
        type: "progress",
        text: `ทำเสร็จแล้ว: ${step.text}`,
        createdAt: nowIso()
      });
      showToast("ทำเสร็จแล้วและบันทึกลงความก้าวหน้าอัตโนมัติ");
    }
    saveState();
    render();
  }

  function renderSteps(project) {
    els.stepList.innerHTML = "";
    els.emptyStepsHint.hidden = project.steps.length > 0;

    project.steps.forEach((step, index) => {
      const li = document.createElement("li");
      li.className = "step-row" + (step.done ? " is-done" : "");

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "step-check";
      checkbox.checked = step.done;
      checkbox.setAttribute("aria-label", `ทำเสร็จ: ${step.text}`);
      checkbox.addEventListener("change", () => toggleStepDone(project, step));

      const span = document.createElement("span");
      span.className = "step-text";
      span.textContent = step.text;

      const actions = document.createElement("div");
      actions.className = "step-actions";

      if (index > 0) {
        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "icon-btn";
        upBtn.title = "เลื่อนขึ้น";
        upBtn.setAttribute("aria-label", "เลื่อนขึ้น");
        upBtn.textContent = "↑";
        upBtn.addEventListener("click", () => {
          const prev = project.steps[index - 1];
          project.steps[index - 1] = step;
          project.steps[index] = prev;
          saveState();
          render();
        });
        actions.appendChild(upBtn);
      }

      if (index < project.steps.length - 1) {
        const downBtn = document.createElement("button");
        downBtn.type = "button";
        downBtn.className = "icon-btn";
        downBtn.title = "เลื่อนลง";
        downBtn.setAttribute("aria-label", "เลื่อนลง");
        downBtn.textContent = "↓";
        downBtn.addEventListener("click", () => {
          const next = project.steps[index + 1];
          project.steps[index + 1] = step;
          project.steps[index] = next;
          saveState();
          render();
        });
        actions.appendChild(downBtn);
      }

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-btn danger-text";
      delBtn.title = "ลบขั้นตอน";
      delBtn.setAttribute("aria-label", "ลบขั้นตอน");
      delBtn.textContent = "×";
      delBtn.addEventListener("click", () => {
        project.steps = project.steps.filter((s) => s.id !== step.id);
        saveState();
        render();
      });

      actions.appendChild(delBtn);
      li.append(checkbox, span, actions);
      els.stepList.appendChild(li);
    });
  }

  function renderLogs(project) {
    els.logFilter.querySelectorAll(".segmented-item").forEach((btn) => {
      const active = btn.dataset.logFilter === state.logFilter;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    const filtered = state.logFilter === "all"
      ? project.logs
      : project.logs.filter((l) => l.type === state.logFilter);

    els.logList.innerHTML = "";
    els.emptyLogsHint.hidden = filtered.length > 0;

    filtered.forEach((log) => {
      const li = document.createElement("li");
      li.className = "log-item";

      const meta = document.createElement("div");
      meta.className = "log-meta";

      const metaLeft = document.createElement("div");
      metaLeft.className = "log-meta-left";

      const kind = document.createElement("span");
      kind.className = "log-kind" + (log.type === "blocker" ? " is-blocker" : log.type === "idea" ? " is-idea" : "");
      kind.textContent = logKindLabel(log.type);

      const time = document.createElement("time");
      time.dateTime = log.createdAt;
      time.textContent = formatThaiDateTime(log.createdAt);

      metaLeft.append(kind, time);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "text-action danger-text";
      delBtn.textContent = "ลบ";
      delBtn.addEventListener("click", () => {
        project.logs = project.logs.filter((l) => l.id !== log.id);
        saveState();
        renderLogs(project);
      });

      meta.append(metaLeft, delBtn);

      const p = document.createElement("p");
      p.className = "log-text";
      p.textContent = log.text;

      li.append(meta, p);
      els.logList.appendChild(li);
    });
  }

  function render() {
    renderFocusAlert();
    renderSidebar();
    renderProjectDetail();
  }

  // Event wiring
  els.mobileMenuBtn.addEventListener("click", () => {
    if (els.sidebar.classList.contains("is-open")) {
      closeMobileSidebar();
    } else {
      openMobileSidebar();
    }
  });

  els.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

  window.matchMedia("(min-width: 821px)").addEventListener("change", (e) => {
    if (e.matches) closeMobileSidebar();
  });

  els.statusFilter.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    state.statusFilter = btn.dataset.filter;
    saveState();
    renderSidebar();
  });

  els.dismissAlertBtn.addEventListener("click", () => {
    state.dismissedAlertCount = state.projects.filter((p) => p.status === "active").length;
    saveState();
    renderFocusAlert();
  });

  // Project status switch
  els.projectStatusToggle.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-status]");
    const project = getSelectedProject();
    if (!btn || !project) return;
    project.status = btn.dataset.status;
    saveState();
    render();
  });

  // Project inline title edit
  els.projectTitle.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      els.projectTitle.blur();
    }
  });

  els.projectTitle.addEventListener("blur", () => {
    const project = getSelectedProject();
    if (!project) return;
    const cleaned = els.projectTitle.textContent.trim();
    if (cleaned) {
      project.name = cleaned;
      saveState();
      renderSidebar();
    } else {
      els.projectTitle.textContent = project.name;
    }
  });

  // Sprint goal edit
  els.projectGoalInput.addEventListener("input", () => {
    const project = getSelectedProject();
    if (!project) return;
    project.goal = els.projectGoalInput.value;
    saveState();
  });

  // Complete next action button
  els.completeNextActionBtn.addEventListener("click", () => {
    const project = getSelectedProject();
    if (!project) return;
    const step = project.steps.find((s) => s.id === els.completeNextActionBtn.dataset.stepId);
    if (step) toggleStepDone(project, step);
  });

  // Auto-log checkbox
  els.autoLogToggle.addEventListener("change", () => {
    state.autoLogOnComplete = els.autoLogToggle.checked;
    saveState();
  });

  // Add step
  els.addStepForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const project = getSelectedProject();
    const text = els.newStepInput.value.trim();
    if (!project || !text) return;
    project.steps.push({ id: makeId(), text, done: false });
    els.newStepInput.value = "";
    saveState();
    render();
  });

  // Log type picker
  els.logTypePicker.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-log-type]");
    if (!btn) return;
    selectedLogType = btn.dataset.logType;
    els.logTypePicker.querySelectorAll(".segmented-item").forEach((item) => {
      const active = item.dataset.logType === selectedLogType;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-checked", String(active));
    });
  });

  // Log filter
  els.logFilter.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-log-filter]");
    if (!btn) return;
    state.logFilter = btn.dataset.logFilter;
    saveState();
    const project = getSelectedProject();
    if (project) renderLogs(project);
  });

  // Add log
  function submitLog() {
    const project = getSelectedProject();
    const text = els.newLogInput.value.trim();
    if (!project || !text) return;
    project.logs.unshift({
      id: makeId(),
      type: selectedLogType,
      text,
      createdAt: nowIso()
    });
    els.newLogInput.value = "";
    if (state.logFilter !== "all" && state.logFilter !== selectedLogType) {
      state.logFilter = "all";
    }
    saveState();
    renderLogs(project);
    showToast("บันทึกความก้าวหน้าแล้ว");
  }

  els.addLogForm.addEventListener("submit", (e) => {
    e.preventDefault();
    submitLog();
  });

  els.newLogInput.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      submitLog();
    }
  });

  // Scratchpad auto-save
  els.projectNotesInput.addEventListener("input", () => {
    const project = getSelectedProject();
    if (!project) return;
    project.notes = els.projectNotesInput.value;
    saveState();
    els.saveIndicator.textContent = "กำลังบันทึก...";
    clearTimeout(saveIndicatorTimer);
    saveIndicatorTimer = setTimeout(() => {
      els.saveIndicator.textContent = cloudEnabled ? "ซิงค์คลาวด์แล้ว" : "บันทึกแล้ว";
    }, 550);
  });

  // Quick brain dump inbox
  els.inboxForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = els.inboxText.value.trim();
    if (!text) return;
    state.inbox.unshift({
      id: makeId(),
      text,
      projectId: els.inboxProjectSelect.value || null,
      createdAt: nowIso()
    });
    els.inboxText.value = "";
    saveState();
    renderInbox();
    showToast("เก็บไอเดียเข้ากล่องแล้ว กลับไปลุยงานหลักต่อได้เลย");
  });

  // Delete project
  els.deleteProjectBtn.addEventListener("click", () => {
    const project = getSelectedProject();
    if (!project) return;
    if (!window.confirm(`ต้องการลบ "${project.name}" และบันทึกทั้งหมดในโปรเจคนี้ใช่หรือไม่?`)) {
      return;
    }
    state.projects = state.projects.filter((p) => p.id !== project.id);
    state.selectedProjectId = state.projects[0] ? state.projects[0].id : null;
    saveState();
    render();
    showToast("ลบโปรเจคแล้ว");
  });

  // New project dialog
  els.newProjectBtn.addEventListener("click", () => {
    els.newProjectForm.reset();
    els.newProjectDialog.showModal();
    els.dialogProjectName.focus();
  });

  const closeDialog = () => els.newProjectDialog.close();
  els.closeDialogBtn.addEventListener("click", closeDialog);
  els.cancelDialogBtn.addEventListener("click", closeDialog);

  els.newProjectForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = els.dialogProjectName.value.trim();
    if (!name) return;
    const newProj = {
      id: makeId(),
      name,
      status: els.dialogProjectStatus.value,
      goal: els.dialogProjectGoal.value.trim(),
      notes: "",
      steps: [],
      logs: []
    };
    state.projects.push(newProj);
    state.selectedProjectId = newProj.id;
    state.statusFilter = "all";
    saveState();
    closeDialog();
    render();
    showToast(`สร้าง "${name}" เรียบร้อย`);
  });

  // Export / Import JSON
  els.exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `focuslog-backup-${stamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("ดาวน์โหลดไฟล์สำรองข้อมูลแล้ว");
  });

  els.importInput.addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.projects)) {
        throw new Error("Invalid format");
      }
      state = {
        ...state,
        ...parsed,
        selectedProjectId: parsed.selectedProjectId || (parsed.projects[0] ? parsed.projects[0].id : null),
        inbox: Array.isArray(parsed.inbox) ? parsed.inbox : []
      };
      saveState();
      render();
      showToast("นำเข้าข้อมูลเรียบร้อย");
    } catch {
      showToast("ไฟล์ไม่ถูกต้อง กรุณาเลือกไฟล์สำรองจาก FocusLog");
    } finally {
      els.importInput.value = "";
    }
  });

  // Passcode unlock & lock handlers
  els.authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const entered = els.authPasscodeInput.value.trim();
    if (!entered) return;
    els.authSubmitBtn.disabled = true;
    els.authSubmitBtn.textContent = "กำลังตรวจสอบ...";
    await initCloudSync(entered, true);
    els.authSubmitBtn.disabled = false;
    els.authSubmitBtn.textContent = "ปลดล็อก";
  });

  els.lockBtn.addEventListener("click", () => {
    cloudEnabled = false;
    cloudPasscode = "";
    try {
      localStorage.removeItem(PASSCODE_KEY);
    } catch {
      // Ignore
    }
    els.lockBtn.hidden = true;
    showAuthGate(false);
  });

  // Pull fresh cloud state when returning to this tab
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && cloudEnabled && !isSyncing && !cloudSyncTimer) {
      initCloudSync(cloudPasscode, false);
    }
  });

  // Initial render + detect cloud backend
  render();
  initCloudSync();
})();
