/* =========================================================
   사랑가득 AI 단톡방 — 화면 동작
   ========================================================= */

(function () {
  'use strict';

  var ROOMS = {
    hall:    { name: '대회의실', icon: '🏛️', desc: '전체 공지와 큰 결정' },
    command: { name: '지휘실',   icon: '🎯', desc: '실행 지시와 검수' },
    lounge:  { name: '라운지',   icon: '☕', desc: '가벼운 아이디어' }
  };

  var STATUS_LABELS = { online: '연결됨', busy: '작업 중', away: '자리비움' };
  var STATUS_ORDER = ['online', 'busy', 'away'];
  var MEMO_CATS = { guide: '도장 지침', prompt: '프롬프트', shared: '공유 메모' };

  var ui = {
    tab: 'rooms',
    room: 'command',
    sender: 'owner',
    editingTask: null,
    editingMemo: null,
    forceScroll: true
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ── 공통 도구 ───────────────────────────── */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function two(n) { return n < 10 ? '0' + n : '' + n; }

  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var h = d.getHours();
    var ap = h < 12 ? '오전' : '오후';
    h = h % 12; if (h === 0) h = 12;
    return ap + ' ' + h + ':' + two(d.getMinutes());
  }

  function dayKey(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }

  function fmtDay(iso) {
    var d = new Date(iso);
    var today = new Date();
    var y = new Date(); y.setDate(today.getDate() - 1);
    var label = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + '일월화수목금토'[d.getDay()] + ')';
    if (dayKey(d) === dayKey(today)) return '오늘 · ' + label;
    if (dayKey(d) === dayKey(y)) return '어제 · ' + label;
    return label;
  }

  function relTime(iso) {
    if (!iso) return '기록 없음';
    var t = new Date(iso).getTime();
    if (isNaN(t)) return '기록 없음';
    var diff = (Date.now() - t) / 1000;
    if (diff < 60) return '방금 전';
    if (diff < 3600) return Math.floor(diff / 60) + '분 전';
    if (diff < 86400) return Math.floor(diff / 3600) + '시간 전';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + '일 전';
    var d = new Date(t);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }

  function linkify(text) {
    return esc(text).replace(/@(피클|부이|키링|제미나이)/g, '<span class="mention">@$1</span>');
  }

  function agentById(id) {
    var list = Store.agents();
    for (var i = 0; i < list.length; i++) if (list[i].agent_id === id) return list[i];
    for (var j = 0; j < (window.DOJO_AGENTS || []).length; j++) {
      if (window.DOJO_AGENTS[j].agent_id === id) return window.DOJO_AGENTS[j];
    }
    return null;
  }

  function agentName(id) {
    var a = agentById(id);
    return a ? a.name : (id || '미지정');
  }

  function agentColor(id) {
    var a = agentById(id);
    return a && a.color ? a.color : '#B79B7B';
  }

  function agentEmoji(id) {
    var a = agentById(id);
    return a && a.emoji ? a.emoji : '🤖';
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add('show'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.hidden = true; }, 220);
    }, 2400);
  }

  /* ── 시작 ────────────────────────────────── */
  function boot() {
    Store.init().then(function (st) {
      applyBranding();

      if (st.lastError) toast('실시간 연결 실패 — 이 기기에만 저장합니다');
      ui.room = (Store.settings().defaultRoom && ROOMS[Store.settings().defaultRoom]) ? Store.settings().defaultRoom : 'command';
      ui.sender = 'owner';

      bindEvents();
      renderSenderChips();
      renderMentionChips();
      switchTab('rooms', true);
      switchRoom(ui.room, true);
      renderAll(true);
      renderConnection(st);

      Store.subscribe(function (state) {
        renderConnection(state);
        renderAll(false);
      });
    }).catch(function (err) {
      toast('시작 중 문제가 생겼습니다: ' + (err && err.message ? err.message : err));
    });
  }

  function applyBranding() {
    var cfg = Store.settings();
    if (cfg.title) {
      $('#appTitle').textContent = cfg.title;
      document.title = cfg.title;
    }
    if (cfg.subtitle) $('#appSubtitle').textContent = cfg.subtitle;
  }

  function renderConnection(st) {
    var badge = $('#connBadge');
    var text = $('#connText');
    var mode = st ? st.mode : Store.mode();
    badge.classList.remove('is-live', 'is-local', 'is-error');

    if (mode === 'live') {
      badge.classList.add('is-live');
      text.textContent = '실시간 연결';
      badge.title = 'Supabase 실시간 연결됨 · 눌러서 설정';
    } else {
      badge.classList.add(st && st.lastError ? 'is-error' : 'is-local');
      text.textContent = '로컬 모드';
      badge.title = (st && st.lastError ? st.lastError + ' · ' : '') + '이 기기에만 저장 중 · 눌러서 설정';
    }
  }

  /* ── 탭 · 회의실 ─────────────────────────── */
  function switchTab(tab, silent) {
    ui.tab = tab;
    $('#app').dataset.tab = tab;

    $$('.tab').forEach(function (btn) {
      var on = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    $$('.panel').forEach(function (p) {
      p.classList.toggle('is-active', p.dataset.panel === tab);
    });

    if (!silent) {
      var main = $('.main');
      if (main) main.scrollTop = 0;
    }
    if (tab === 'rooms') ui.forceScroll = true;
  }

  function switchRoom(room, silent) {
    if (!ROOMS[room]) room = 'command';
    ui.room = room;
    $$('#roomTabs .subtab').forEach(function (btn) {
      var on = btn.dataset.room === room;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ui.forceScroll = true;
    renderMessages();
    if (!silent) renderMeta();
  }

  function renderMeta() {
    var online = Store.agents().filter(function (a) { return a.status === 'online'; }).length;
    var r = ROOMS[ui.room];
    $('#roomMeta').textContent = r.icon + ' ' + r.name + ' · ON ' + (online + 1) + '명';
  }

  /* ── 메시지 ──────────────────────────────── */
  function renderMessages() {
    var box = $('#messages');
    if (!box) return;

    var near = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    var list = Store.messages().filter(function (m) { return m.room === ui.room; });

    var html = '';
    var lastDay = '';

    if (!list.length) {
      html = '<div class="empty">아직 대화가 없습니다.<br>' +
             '아래 입력창에서 관장님으로 말을 걸거나, ' +
             'AI를 골라 테스트 메시지를 보내 보세요.</div>';
    }

    list.forEach(function (m) {
      var d = new Date(m.created_at);
      var k = dayKey(d);
      if (k !== lastDay) {
        html += '<div class="day-divider"><span>' + esc(fmtDay(m.created_at)) + '</span></div>';
        lastDay = k;
      }
      html += messageHtml(m);
    });

    box.innerHTML = html;

    if (near || ui.forceScroll) {
      box.scrollTop = box.scrollHeight;
      ui.forceScroll = false;
    }
  }

  function messageHtml(m) {
    if (m.sender_type === 'system') {
      return '<div class="day-divider"><span>' + esc(m.body) + '</span></div>';
    }

    if (m.sender_type === 'owner') {
      return '<div class="msg owner">' +
        '<div class="msg-main">' +
          '<div class="bubble owner-bubble">' + linkify(m.body) + '</div>' +
          '<time class="msg-time">' + esc(fmtTime(m.created_at)) + '</time>' +
        '</div>' +
        '<div class="avatar" aria-hidden="true">👑</div>' +
      '</div>';
    }

    var a = agentById(m.sender_id);
    var name = m.sender_name || (a ? a.name : m.sender_id);
    var role = a ? a.role : '';
    var color = a ? a.color : '#B79B7B';
    var emoji = a ? a.emoji : '🤖';

    return '<div class="msg agent">' +
      '<div class="avatar" style="--ac:' + esc(color) + ';border-color:' + esc(color) + '33" aria-hidden="true">' + esc(emoji) + '</div>' +
      '<div class="msg-main">' +
        '<div class="msg-head"><b>' + esc(name) + '</b>' +
          (role ? '<span class="role">' + esc(role) + '</span>' : '') +
          '<time>' + esc(fmtTime(m.created_at)) + '</time>' +
        '</div>' +
        '<div class="bubble">' + linkify(m.body) + '</div>' +
      '</div>' +
    '</div>';
  }

  function sendMessage() {
    var input = $('#msgInput');
    var body = input.value.trim();
    if (!body) { input.focus(); return; }

    var senderId = ui.sender;
    var payload;

    if (senderId === 'owner') {
      payload = { sender_type: 'owner', sender_id: 'owner', sender_name: '관장님' };
    } else {
      var a = agentById(senderId);
      payload = {
        sender_type: 'agent',
        sender_id: senderId,
        sender_name: a ? a.name : senderId
      };
    }

    payload.room = ui.room;
    payload.body = body;

    input.value = '';
    autoGrow(input);
    ui.forceScroll = true;

    Store.addMessage(payload).catch(function (err) {
      input.value = body;
      autoGrow(input);
      toast('전송 실패: ' + (err && err.message ? err.message : err));
    });
  }

  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }

  /* ── 발신 · 호출 칩 ──────────────────────── */
  function renderSenderChips() {
    var box = $('#senderChips');
    var html = '<button type="button" class="chip is-active" data-sender="owner">' +
                 '<span class="cdot" style="--ac:#B07A3E"></span>👑 관장님</button>';

    Store.agents().forEach(function (a) {
      html += '<button type="button" class="chip" data-sender="' + esc(a.agent_id) + '">' +
                '<span class="cdot" style="--ac:' + esc(a.color) + '"></span>' +
                esc(a.emoji) + ' ' + esc(a.name) + '</button>';
    });

    box.innerHTML = html;
    syncSenderChips();
  }

  function syncSenderChips() {
    $$('#senderChips .chip').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.sender === ui.sender);
    });
  }

  function renderMentionChips() {
    var box = $('#mentionChips');
    var html = '';
    Store.agents().forEach(function (a) {
      html += '<button type="button" class="chip" data-mention="' + esc(a.name) + '">' +
                '<span class="cdot" style="--ac:' + esc(a.color) + '"></span>@' + esc(a.name) + '</button>';
    });
    box.innerHTML = html;
  }

  function insertMention(name) {
    var input = $('#msgInput');
    var start = input.selectionStart || input.value.length;
    var end = input.selectionEnd || input.value.length;
    var before = input.value.slice(0, start);
    var after = input.value.slice(end);
    var needSpace = before && !/\s$/.test(before) ? ' ' : '';
    var insert = needSpace + '@' + name + ' ';
    input.value = before + insert + after;
    var pos = (before + insert).length;
    input.focus();
    try { input.setSelectionRange(pos, pos); } catch (e) {}
    autoGrow(input);
  }

  /* ── 작업실 ──────────────────────────────── */
  function renderBoard() {
    var lists = { doing: [], waiting: [], done: [] };

    Store.tasks().forEach(function (t) {
      var s = lists[t.status] ? t.status : 'waiting';
      lists[s].push(t);
    });

    lists.doing.sort(byCreated);
    lists.waiting.sort(byCreated);
    lists.done.sort(function (a, b) { return new Date(b.updated_at) - new Date(a.updated_at); });

    $('#countDoing').textContent = lists.doing.length;
    $('#countWaiting').textContent = lists.waiting.length;
    $('#countDone').textContent = lists.done.length;

    ['doing', 'waiting', 'done'].forEach(function (status) {
      var box = $('#list' + status.charAt(0).toUpperCase() + status.slice(1));
      if (!box) return;
      if (!lists[status].length) {
        box.innerHTML = '<div class="empty">비어 있어요</div>';
        return;
      }
      box.innerHTML = lists[status].map(taskCardHtml).join('');
    });
  }

  function byCreated(a, b) { return new Date(a.created_at) - new Date(b.created_at); }

  function taskCardHtml(t) {
    var who = t.assignee ? (agentEmoji(t.assignee) + ' ' + agentName(t.assignee)) : '미지정';
    return '<article class="task-card' + (t.status === 'done' ? ' is-done' : '') + '" data-task="' + esc(t.id) + '" tabindex="0" role="button">' +
      '<div class="task-title">' + esc(t.title) + '</div>' +
      (t.detail ? '<div class="task-detail">' + esc(t.detail) + '</div>' : '') +
      '<div class="task-foot">' +
        '<span class="task-assignee" style="border-left:3px solid ' + esc(agentColor(t.assignee)) + '">' + esc(who) + '</span>' +
        '<span class="task-time">' + esc(relTime(t.updated_at || t.created_at)) + '</span>' +
      '</div>' +
    '</article>';
  }

  function openTaskModal(id) {
    var t = null;
    if (id) {
      Store.tasks().forEach(function (x) { if (x.id === id) t = x; });
      if (!t) return;
    }
    ui.editingTask = t ? t.id : null;

    $('#taskTitle').textContent = t ? '작업 수정' : '새 작업';
    $('#taskTitleInput').value = t ? t.title : '';
    $('#taskDetailInput').value = t ? (t.detail || '') : '';
    $('#taskStatus').value = t ? t.status : 'waiting';

    var select = $('#taskAssignee');
    var opts = '<option value="">미지정</option>';
    Store.agents().forEach(function (a) {
      opts += '<option value="' + esc(a.agent_id) + '">' + esc(a.emoji + ' ' + a.name + ' (' + a.role + ')') + '</option>';
    });
    select.innerHTML = opts;
    select.value = t ? (t.assignee || '') : '';

    $('#deleteTaskBtn').hidden = !t;
    openModal('taskModal');
    setTimeout(function () { $('#taskTitleInput').focus(); }, 80);
  }

  function saveTask() {
    var title = $('#taskTitleInput').value.trim();
    if (!title) { toast('작업 이름을 적어 주세요'); $('#taskTitleInput').focus(); return; }

    var payload = {
      title: title,
      detail: $('#taskDetailInput').value.trim(),
      status: $('#taskStatus').value,
      assignee: $('#taskAssignee').value
    };

    var p = ui.editingTask ? Store.updateTask(ui.editingTask, payload) : Store.addTask(payload);
    p.then(function () {
      closeModal('taskModal');
      toast(ui.editingTask ? '작업을 고쳤습니다' : '작업을 추가했습니다');
    }).catch(function (err) {
      toast('저장 실패: ' + (err && err.message ? err.message : err));
    });
  }

  function deleteTask() {
    if (!ui.editingTask) return;
    if (!window.confirm('이 작업을 지울까요? 되돌릴 수 없습니다.')) return;
    Store.deleteTask(ui.editingTask).then(function () {
      closeModal('taskModal');
      toast('작업을 지웠습니다');
    }).catch(function (err) {
      toast('삭제 실패: ' + (err && err.message ? err.message : err));
    });
  }

  /* ── 비서현황 ────────────────────────────── */
  function renderAgents() {
    var msgs = Store.messages();
    var today = dayKey(new Date());
    var html = '';

    Store.agents().forEach(function (a) {
      var last = null, todayCount = 0;
      msgs.forEach(function (m) {
        if (m.sender_id !== a.agent_id) return;
        if (!last || new Date(m.created_at) > new Date(last)) last = m.created_at;
        if (dayKey(new Date(m.created_at)) === today) todayCount++;
      });

      var status = STATUS_LABELS[a.status] ? a.status : 'online';
      var isTeam = a.agent_id === 'pickle';

      html += '<article class="agent-card" style="--ac:' + esc(a.color) + '">' +
        '<div class="agent-top">' +
          '<div class="agent-avatar" aria-hidden="true">' + esc(a.emoji) + '</div>' +
          '<div class="agent-id">' +
            '<div class="agent-name">' + esc(a.name) +
              (isTeam ? '<span class="badge-team">팀장</span>' : '') +
            '</div>' +
            '<div class="agent-role">' + esc(a.role_full || a.role) + '</div>' +
          '</div>' +
          '<button class="status-pill ' + esc(status) + '" data-agent="' + esc(a.agent_id) + '" type="button" title="눌러서 상태 바꾸기">' +
            '<span class="sdot"></span>' + esc(STATUS_LABELS[status]) +
          '</button>' +
        '</div>' +
        '<div class="agent-rows">' +
          '<div class="agent-row"><span class="k">담당</span><span class="tag-wrap">' +
            (a.areas && a.areas.length ? a.areas.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') : '<span class="tag">미지정</span>') +
          '</span></div>' +
          '<div class="agent-row"><span class="k">응답 주기</span><span>' + esc(a.cycle || '-') + '</span></div>' +
          '<div class="agent-row"><span class="k">마지막 활동</span><span>' + esc(last ? relTime(last) : '기록 없음') + '</span></div>' +
          '<div class="agent-row"><span class="k">오늘 메시지</span><span>' + todayCount + '건</span></div>' +
        '</div>' +
      '</article>';
    });

    $('#agentGrid').innerHTML = html;
  }

  function cycleAgentStatus(agentId) {
    var a = agentById(agentId);
    if (!a) return;
    var idx = STATUS_ORDER.indexOf(a.status);
    var next = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
    Store.updateAgent(agentId, { status: next }).then(function () {
      toast(a.name + ' — ' + STATUS_LABELS[next]);
    }).catch(function (err) {
      toast('상태 변경 실패: ' + (err && err.message ? err.message : err));
    });
  }

  /* ── 메모 ────────────────────────────────── */
  function renderMemos() {
    var list = Store.memos().slice().sort(function (a, b) {
      return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
    });

    if (!list.length) {
      $('#memoList').innerHTML = '<div class="empty">저장된 메모가 없습니다. 오른쪽 위 <b>+ 새 메모</b>로 추가해 보세요.</div>';
      return;
    }

    $('#memoList').innerHTML = list.map(function (m) {
      var cat = MEMO_CATS[m.category] ? m.category : 'shared';
      return '<article class="memo-card" data-memo="' + esc(m.id) + '" tabindex="0" role="button">' +
        '<span class="memo-cat ' + esc(cat) + '">' + esc(MEMO_CATS[cat]) + '</span>' +
        '<div class="memo-title">' + esc(m.title) + '</div>' +
        '<div class="memo-body">' + esc(m.body) + '</div>' +
      '</article>';
    }).join('');
  }

  function openMemoModal(id) {
    var m = null;
    if (id) {
      Store.memos().forEach(function (x) { if (x.id === id) m = x; });
      if (!m) return;
    }
    ui.editingMemo = m ? m.id : null;

    $('#memoTitle').textContent = m ? '메모 수정' : '새 메모';
    $('#memoCategory').value = m ? (m.category || 'shared') : 'guide';
    $('#memoTitleInput').value = m ? m.title : '';
    $('#memoBodyInput').value = m ? (m.body || '') : '';
    $('#deleteMemoBtn').hidden = !m;

    openModal('memoModal');
    setTimeout(function () { $('#memoTitleInput').focus(); }, 80);
  }

  function saveMemo() {
    var title = $('#memoTitleInput').value.trim();
    var body = $('#memoBodyInput').value.trim();
    if (!title) { toast('제목을 적어 주세요'); $('#memoTitleInput').focus(); return; }

    var payload = { category: $('#memoCategory').value, title: title, body: body };
    var p = ui.editingMemo ? Store.updateMemo(ui.editingMemo, payload) : Store.addMemo(payload);

    p.then(function () {
      closeModal('memoModal');
      toast('메모를 저장했습니다');
    }).catch(function (err) {
      toast('저장 실패: ' + (err && err.message ? err.message : err));
    });
  }

  function deleteMemo() {
    if (!ui.editingMemo) return;
    if (!window.confirm('이 메모를 지울까요? 되돌릴 수 없습니다.')) return;
    Store.deleteMemo(ui.editingMemo).then(function () {
      closeModal('memoModal');
      toast('메모를 지웠습니다');
    }).catch(function (err) {
      toast('삭제 실패: ' + (err && err.message ? err.message : err));
    });
  }

  /* ── 모달 ────────────────────────────────── */
  function openModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    document.body.style.overflow = '';
  }

  /* ── 설정 ────────────────────────────────── */
  function openSettings() {
    var s = Store.settings();
    $('#setRoomKey').value = s.roomKey || 'demo-room';
    $('#setUrl').value = s.supabaseUrl || '';
    $('#setKey').value = s.supabaseAnonKey || '';
    $('#setMode').textContent = Store.mode() === 'live' ? '실시간 연결 (Supabase)' : '로컬 모드 (이 브라우저에만)';
    openModal('settingsModal');
  }

  function saveSettingsForm() {
    var roomKey = $('#setRoomKey').value.trim() || 'demo-room';
    var url = $('#setUrl').value.trim();
    var key = $('#setKey').value.trim();

    Store.saveSettings({ roomKey: roomKey, supabaseUrl: url, supabaseAnonKey: key });
    closeModal('settingsModal');
    toast('저장했습니다. 새로 고칩니다…');
    setTimeout(function () { window.location.reload(); }, 600);
  }

  function testConnection() {
    var url = $('#setUrl').value.trim().replace(/\/+$/, '');
    var key = $('#setKey').value.trim();
    var roomKey = $('#setRoomKey').value.trim() || 'demo-room';

    if (!url || !key) { toast('URL과 anon key를 먼저 넣어 주세요'); return; }
    if (!/^https:\/\/.+\.supabase\.co$/.test(url)) { toast('주소 형식을 확인해 주세요 (https://____.supabase.co)'); return; }

    toast('연결 확인 중…');
    fetch(url + '/rest/v1/messages?select=id&limit=1', {
      headers: {
        'apikey': key,
        'Authorization': 'Bearer ' + key,
        'x-room-key': roomKey
      }
    }).then(function (res) {
      if (res.ok) { toast('연결 성공 — 저장하면 실시간으로 바뀝니다'); return; }
      return res.text().then(function (t) {
        throw new Error(res.status + ' ' + t.slice(0, 120));
      });
    }).catch(function (err) {
      toast('연결 실패: ' + (err && err.message ? err.message : err));
    });
  }

  /* ── 이벤트 ──────────────────────────────── */
  function bindEvents() {
    $$('.tab').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.dataset.tab); });
    });

    $$('#roomTabs .subtab').forEach(function (btn) {
      btn.addEventListener('click', function () { switchRoom(btn.dataset.room); });
    });

    $('#senderChips').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-sender]');
      if (!btn) return;
      ui.sender = btn.dataset.sender;
      syncSenderChips();
      $('#msgInput').focus();
    });

    $('#mentionChips').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mention]');
      if (!btn) return;
      insertMention(btn.dataset.mention);
    });

    $('#composerForm').addEventListener('submit', function (e) {
      e.preventDefault();
      sendMessage();
    });

    $('#msgInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendMessage();
      }
    });
    $('#msgInput').addEventListener('input', function (e) { autoGrow(e.target); });

    $('#addTaskBtn').addEventListener('click', function () { openTaskModal(null); });
    $('#saveTaskBtn').addEventListener('click', saveTask);
    $('#deleteTaskBtn').addEventListener('click', deleteTask);

    $('#board').addEventListener('click', function (e) {
      var card = e.target.closest('[data-task]');
      if (card) openTaskModal(card.dataset.task);
    });
    $('#board').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('[data-task]');
      if (card) { e.preventDefault(); openTaskModal(card.dataset.task); }
    });

    $('#agentGrid').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-agent]');
      if (btn) cycleAgentStatus(btn.dataset.agent);
    });

    $('#addMemoBtn').addEventListener('click', function () { openMemoModal(null); });
    $('#saveMemoBtn').addEventListener('click', saveMemo);
    $('#deleteMemoBtn').addEventListener('click', deleteMemo);
    $('#memoList').addEventListener('click', function (e) {
      var card = e.target.closest('[data-memo]');
      if (card) openMemoModal(card.dataset.memo);
    });
    $('#memoList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('[data-memo]');
      if (card) { e.preventDefault(); openMemoModal(card.dataset.memo); }
    });

    $('#settingsBtn').addEventListener('click', openSettings);
    $('#connBadge').addEventListener('click', openSettings);
    $('#saveSettings').addEventListener('click', saveSettingsForm);
    $('#testConn').addEventListener('click', testConnection);

    $('#toggleKey').addEventListener('click', function () {
      var input = $('#setKey');
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      $('#toggleKey').textContent = show ? '가리기' : '보기';
    });

    $('#resetLocal').addEventListener('click', function () {
      if (Store.mode() === 'live') {
        toast('실시간 연결 중에는 Supabase 대시보드에서 지워 주세요');
        return;
      }
      if (!window.confirm('이 브라우저에 저장된 대화·작업·메모를 모두 지우고 예시로 되돌립니다. 계속할까요?')) return;
      Store.resetLocal();
      toast('이 기기의 데이터를 초기화했습니다');
    });

    $$('[data-close]').forEach(function (el) {
      el.addEventListener('click', function () { closeModal(el.dataset.close); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      ['settingsModal', 'taskModal', 'memoModal'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el && !el.hidden) closeModal(id);
      });
    });

    window.addEventListener('storage', function (e) {
      if (!e.key || e.key.indexOf('dojoRoom:') !== 0) return;
      if (Store.mode() !== 'local') return;
      Store.reload();
    });
  }

  /* ── 전체 그리기 ─────────────────────────── */
  function renderAll() {
    renderMessages();
    renderMeta();
    renderBoard();
    renderAgents();
    renderMemos();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
