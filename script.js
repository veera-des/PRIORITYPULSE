// ====== Storage & State ======
const LS_KEY = 'stm_tasks_v1';
const ALERT_KEY = 'stm_alerted_ids_v1';
let tasks = loadTasks();
let editingId = null;

function loadTasks(){
  try { 
    const storedTasks = JSON.parse(localStorage.getItem(LS_KEY)) || [];
    // Ensure all tasks have proper structure
    return storedTasks.map(task => ({
      id: task.id || crypto.randomUUID(),
      title: task.title || '',
      deadline: task.deadline || new Date().toISOString().slice(0,10),
      desc: task.desc || '',
      status: task.status || 'Pending',
      category: task.category || ''
    }));
  } catch { 
    return []; 
  }
}

function saveTasks(){ 
  localStorage.setItem(LS_KEY, JSON.stringify(tasks)); 
}

function loadAlerted(){ 
  try{ return new Set(JSON.parse(localStorage.getItem(ALERT_KEY))||[]) }catch{ return new Set() } 
}

function saveAlerted(set){ 
  localStorage.setItem(ALERT_KEY, JSON.stringify([...set])); 
}

// ====== Utils ======
const fmt = (d) => new Date(d).toLocaleDateString(undefined,{year:'numeric', month:'short', day:'numeric'});
const todayStr = () => new Date().toISOString().slice(0,10);
const isOverdue = (t) => t.status !== 'Completed' && new Date(t.deadline) < new Date(new Date().toDateString());

// ====== DOM ======
const taskForm = document.getElementById('taskForm');
const submitBtn = document.getElementById('submitBtn');
const resetBtn = document.getElementById('resetBtn');
const demoBtn = document.getElementById('demoBtn');

const titleEl = document.getElementById('title');
const deadlineEl = document.getElementById('deadline');
const descEl = document.getElementById('desc');
const statusEl = document.getElementById('status');
const catEl = document.getElementById('category');

const taskList = document.getElementById('taskList');
const tpl = document.getElementById('taskTemplate');

const progressBar = document.getElementById('progressBar');
const kpiCount = document.getElementById('kpiCount');
const kpiPercent = document.getElementById('kpiPercent');

const searchEl = document.getElementById('search');
const filterEl = document.getElementById('filter');
const sortEl = document.getElementById('sort');

// Tabs & Calendar
const tabList = document.getElementById('tab-list');
const tabCal = document.getElementById('tab-cal');
const panelList = document.getElementById('panel-list');
const panelCal = document.getElementById('panel-cal');
const calendar = document.getElementById('calendar');
const monthLabel = document.getElementById('monthLabel');
const prevMonth = document.getElementById('prevMonth');
const nextMonth = document.getElementById('nextMonth');

let calCursor = new Date(); // current month view

// ====== Rendering ======
function render(){
  renderList();
  renderProgress();
  renderCalendar();
}

function renderList(){
  taskList.innerHTML = '';
  let list = [...tasks];

  // Search by title only
  const q = (searchEl.value||'').toLowerCase().trim();
  if(q) list = list.filter(t => t.title.toLowerCase().includes(q));

  // Filter
  const f = filterEl.value;
  if(f !== 'all'){
    if(f === 'overdue') list = list.filter(isOverdue);
    else list = list.filter(t => t.status === f);
  }

  // Sort
  const s = sortEl.value;
  if(s === 'deadline-asc') list.sort((a,b) => a.deadline.localeCompare(b.dealiness));
  if(s === 'deadline-desc') list.sort((a,b) => b.deadline.localeCompare(a.deadline));
  if(s === 'status') list.sort((a,b) => a.status.localeCompare(b.status));
  if(s === 'title') list.sort((a,b) => a.title.localeCompare(b.title));

  if(list.length === 0){
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No tasks. Add some from the left!';
    taskList.appendChild(empty);
    return;
  }

  for(const t of list){
    const node = tpl.content.firstElementChild.cloneNode(true);
    node.querySelector('.title').textContent = t.title;
    node.querySelector('.desc').textContent = t.desc || '—';
    const d = node.querySelector('.deadline');
    d.textContent = 'Due: ' + fmt(t.deadline);
    if(isOverdue(t)) d.classList.add('overdue');
    const sEl = node.querySelector('.status');
    sEl.textContent = t.status;
    sEl.classList.add('status-' + t.status.replace(' ','\\ '));
    const cat = node.querySelector('.cat');
    if(t.category){ 
      cat.hidden = false; 
      cat.textContent = t.category; 
    }

    node.querySelector('.edit').onclick = () => beginEdit(t.id);
    node.querySelector('.advance').onclick = () => advanceStatus(t.id);
    node.querySelector('.complete').onclick = () => setStatus(t.id, 'Completed');
    node.querySelector('.delete').onclick = () => removeTask(t.id);

    taskList.appendChild(node);
  }
}

function renderProgress(){
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'Completed').length;
  const pct = total ? Math.round((done/total)*100) : 0;
  
  // Update the progress bar
  progressBar.style.width = pct + '%';
  
  // Update text indicators
  kpiCount.textContent = `${done}/${total} completed`;
  kpiPercent.textContent = `${pct}%`;
  
  // Add pulse animation when progress changes
  progressBar.classList.remove('pulse');
  setTimeout(() => progressBar.classList.add('pulse'), 10);
}

function renderCalendar(){
  // Simple month grid with tasks count badges
  const y = calCursor.getFullYear();
  const m = calCursor.getMonth();
  const first = new Date(y, m, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(y, m+1, 0).getDate();
  const monthName = calCursor.toLocaleString(undefined, {month:'long', year:'numeric'});
  monthLabel.textContent = monthName;

  calendar.innerHTML = '';

  // Leading blanks from previous month
  for(let i = 0; i < startDay; i++){
    const cell = document.createElement('div');
    cell.className = 'cal-cell empty';
    calendar.appendChild(cell);
  }

  for(let day = 1; day <= daysInMonth; day++){
    const cell = document.createElement('div');
    cell.className = 'cal-cell';
    const label = document.createElement('div');
    label.className = 'cal-day';
    label.textContent = day;
    cell.appendChild(label);

    const iso = new Date(y, m, day).toISOString().slice(0,10);
    const onDay = tasks.filter(t => t.deadline === iso);
    if(onDay.length){
      const badge = document.createElement('div');
      badge.className = 'cal-badge';
      const done = onDay.filter(t => t.status === 'Completed').length;
      badge.textContent = `${done}/${onDay.length} done`;
      cell.appendChild(badge);
    }

    cell.onclick = () => {
      // Quick filter by that date
      filterEl.value = 'all';
      searchEl.value = '';
      sortEl.value = 'deadline-asc';
      // Temporary view: show only selected date
      const selectedDate = iso;
      taskList.innerHTML = '';
      const subset = tasks.filter(t => t.deadline === selectedDate);
      if(subset.length === 0){
        const empty = document.createElement('div');
        empty.className = 'empty';
        empty.textContent = 'No tasks due on ' + fmt(selectedDate);
        taskList.appendChild(empty);
      } else {
        for(const t of subset){
          const node = tpl.content.firstElementChild.cloneNode(true);
          node.querySelector('.title').textContent = t.title;
          node.querySelector('.desc').textContent = t.desc || '—';
          const d = node.querySelector('.deadline'); 
          d.textContent = 'Due: ' + fmt(t.deadline);
          const sEl = node.querySelector('.status'); 
          sEl.textContent = t.status; 
          sEl.classList.add('status-' + t.status.replace(' ','\\ '));
          const cat = node.querySelector('.cat'); 
          if(t.category){ 
            cat.hidden = false; 
            cat.textContent = t.category; 
          }
          node.querySelector('.edit').onclick = () => beginEdit(t.id);
          node.querySelector('.advance').onclick = () => advanceStatus(t.id);
          node.querySelector('.complete').onclick = () => setStatus(t.id, 'Completed');
          node.querySelector('.delete').onclick = () => removeTask(t.id);
          taskList.appendChild(node);
        }
      }
      // Switch to list tab
      setTab('list');
    };

    calendar.appendChild(cell);
  }
}

// ====== CRUD ======
function addTask(data){
  const id = crypto.randomUUID();
  tasks.push({id, ...data});
  saveTasks();
  render();
}

function updateTask(id, patch){
  const i = tasks.findIndex(t => t.id === id);
  if(i > -1){ 
    tasks[i] = {...tasks[i], ...patch}; 
    saveTasks(); 
    render(); 
  }
}

function removeTask(id){
  tasks = tasks.filter(t => t.id !== id);
  saveTasks(); 
  render();
}

function setStatus(id, status){ 
  updateTask(id, {status}); 
}

function advanceStatus(id){
  const t = tasks.find(x => x.id === id);
  if(!t) return;
  const order = ['Pending','In Progress','Completed'];
  const idx = order.indexOf(t.status);
  const next = order[Math.min(idx+1, order.length-1)];
  updateTask(id, {status: next});
}

function beginEdit(id){
  const t = tasks.find(x => x.id === id);
  if(!t) return;
  editingId = id;
  document.getElementById('formTitle').textContent = 'Edit Task';
  submitBtn.textContent = 'Save Changes';
  titleEl.value = t.title;
  deadlineEl.value = t.deadline;
  descEl.value = t.desc || '';
  statusEl.value = t.status;
  catEl.value = t.category || '';
  titleEl.focus();
}

function resetForm(){
  editingId = null;
  taskForm.reset();
  document.getElementById('formTitle').textContent = 'Add Task';
  submitBtn.textContent = 'Add Task';
  // Default date today
  deadlineEl.value = todayStr();
}

// ====== Alerts for overdue ======
function startOverdueWatcher(){
  const alerted = loadAlerted();
  function tick(){
    const now = new Date();
    const due = tasks.filter(t => isOverdue(t));
    for(const t of due){
      if(!alerted.has(t.id)){
        alert(`Overdue: "${t.title}" was due on ${fmt(t.deadline)}. Update status or reschedule!`);
        alerted.add(t.id);
      }
    }
    saveAlerted(alerted);
  }
  tick();
  setInterval(tick, 60*1000); // Check every minute
}

// ====== Tabs ======
function setTab(which){
  const listActive = which === 'list';
  tabList.classList.toggle('active', listActive);
  tabCal.classList.toggle('active', !listActive);
  panelList.hidden = !listActive;
  panelCal.hidden = listActive;
}

// ====== Events ======
taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = {
    title: titleEl.value.trim(),
    deadline: deadlineEl.value,
    desc: (descEl.value||'').trim(),
    status: statusEl.value,
    category: (catEl.value||'').trim()
  };
  if(!data.title || !data.deadline){ return; }
  if(editingId){ 
    updateTask(editingId, data); 
  } else { 
    addTask(data); 
  }
  resetForm();
});

resetBtn.onclick = resetForm;

demoBtn.onclick = () => {
  const base = todayStr();
  const d = new Date(base);
  const sample = [
    {title:'DS Lab Report', desc:'Finish exp 5 graphs', days: 1, status:'Pending', category:'Project'},
    {title:'Math Quiz', desc:'Ch 6–7 revision', days: 0, status:'In Progress', category:'Exam'},
    {title:'Group PPT', desc:'Slides 10–15', days: 3, status:'Pending', category:'Project'},
    {title:'Gym', desc:'Leg day 💪', days: 2, status:'Completed', category:'Personal'},
    {title:'Chemistry Assignment', desc:'Organic naming', days: -1, status:'Pending', category:'Assignment'}
  ];
  for(const s of sample){
    const dt = new Date(d); 
    dt.setDate(dt.getDate()+s.days);
    addTask({
      title: s.title, 
      desc: s.desc, 
      deadline: dt.toISOString().slice(0,10), 
      status: s.status, 
      category: s.category
    });
  }
};

searchEl.oninput = render;
filterEl.onchange = render;
sortEl.onchange = render;

tabList.onclick = () => setTab('list');
tabCal.onclick = () => setTab('cal');

prevMonth.onclick = () => { 
  calCursor.setMonth(calCursor.getMonth()-1); 
  renderCalendar(); 
};

nextMonth.onclick = () => { 
  calCursor.setMonth(calCursor.getMonth()+1); 
  renderCalendar(); 
};

// ====== Init ======
(function init(){
  resetForm();
  render();
  startOverdueWatcher();
})();