/* =========================================================
   사랑가득 AI 단톡방 — 저장소
   ---------------------------------------------------------
   · 로컬 모드  : localStorage (인터넷·서버 없이 바로 동작)
   · 실시간 모드: Supabase (같은 방 키를 쓰는 기기·AI끼리 공유)
   두 모드를 같은 함수로 다루기 위해 얇은 어댑터로 감쌌습니다.
   ========================================================= */

(function (global) {
  'use strict';

  var PREFIX = 'dojoRoom:';
  var MENTION_RE = /@(피클|부이|키링|제미나이)/g;
  var AGENT_NAMES = { pickle: '피클', vooy: '부이', keyring: '키링', gemini: '제미나이' };

  var state = {
    mode: 'local',          // 'local' | 'live'
    message: '',            // 연결 상태 설명
    roomKey: 'demo-room',
    settings: {},
    data: { messages: [], tasks: [], memos: [], agents: [] },
    lastError: ''
  };

  var sb = null;
  var channel = null;
  var bc = null;
  var listeners = [];

  /* ── 작은 도구들 ─────────────────────────── */
  function uid(p) {
    var rnd = Math.random().toString(36).slice(2, 10);
    return (p || 'id') + '_' + Date.now().toString(36) + rnd;
  }

  function nowIso() { return new Date().toISOString(); }

  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }

  function extractMentions(text) {
    var out = [], m;
    MENTION_RE.lastIndex = 0;
    while ((m = MENTION_RE.exec(text || '')) !== null) {
      var id = null;
      for (var k in AGENT_NAMES) if (AGENT_NAMES[k] === m[1]) id = k;
      if (id && out.indexOf(id) === -1) out.push(id);
    }
    return out;
  }

  function notify() {
    var snapshot = listeners.slice();
    for (var i = 0; i < snapshot.length; i++) {
      try { snapshot[i](state); } catch (e) { /* 한 리스너 오류가 다른 리스너를 막지 않게 */ }
    }
  }

  function readJson(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function writeJson(key, value) {
    try { global.localStorage.setItem(key, JSON.stringify(value)); }
    catch (e) { /* 저장 공간 부족 등 — 화면은 계속 동작 */ }
  }

  /* ── 설정 ────────────────────────────────── */
  function applyHashSetup() {
    try {
      var hash = global.location && global.location.hash ? global.location.hash : '';
      if (!hash || hash.indexOf('#setup=') !== 0) return;
      var params = new URLSearchParams(hash.slice(7));
      var url = (params.get('url') || '').trim();
      var key = (params.get('key') || '').trim();
      var room = (params.get('room') || '').trim();
      if (!url || !key) return;
      var cur = readJson(PREFIX + 'settings', null) || {};
      cur.supabaseUrl = url;
      cur.supabaseAnonKey = key;
      if (room) cur.roomKey = room;
      writeJson(PREFIX + 'settings', cur);
      if (global.history && global.history.replaceState) {
        global.history.replaceState(null, '', global.location.pathname + global.location.search);
      }
    } catch (e) {}
  }

  function loadSettings() {
    applyHashSetup();
    var base = {};
    var def = global.DOJO_CONFIG || {};
    for (var k in def) base[k] = def[k];
    var saved = readJson(PREFIX + 'settings', null);
    if (saved && typeof saved === 'object') {
      for (var j in saved) base[j] = saved[j];
    }
    if (!base.roomKey) base.roomKey = 'demo-room';
    return base;
  }

  function saveSettings(patch) {
    var next = loadSettings();
    for (var k in patch) next[k] = patch[k];
    writeJson(PREFIX + 'settings', next);
    state.settings = next;
    return next;
  }

  /* ── 로컬 저장 ───────────────────────────── */
  function lsKey(kind) { return PREFIX + state.roomKey + ':' + kind; }

  function seedLocal() {
    var now = Date.now();
    var seed = global.DOJO_SEED || { messages: [], tasks: [], memos: [] };

    var messages = (seed.messages || []).map(function (m, i) {
      return {
        id: uid('m'),
        room_key: state.roomKey,
        room: m.room,
        sender_type: m.sender_type,
        sender_id: m.sender_id,
        sender_name: m.sender_name,
        body: m.body,
        mentions: extractMentions(m.body),
        created_at: new Date(now - (m.minutesAgo || 0) * 60000).toISOString()
      };
    }).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });

    var tasks = (seed.tasks || []).map(function (t, i) {
      return {
        id: uid('t'),
        room_key: state.roomKey,
        title: t.title,
        detail: t.detail || '',
        status: t.status || 'waiting',
        assignee: t.assignee || '',
        sort_order: i,
        created_at: new Date(now - (i + 1) * 3600000).toISOString(),
        updated_at: new Date(now - (i + 1) * 3600000).toISOString()
      };
    });

    var memos = (seed.memos || []).map(function (m, i) {
      return {
        id: uid('n'),
        room_key: state.roomKey,
        category: m.category || 'shared',
        title: m.title,
        body: m.body,
        updated_at: new Date(now - (i + 1) * 1800000).toISOString()
      };
    });

    writeJson(lsKey('messages'), messages);
    writeJson(lsKey('tasks'), tasks);
    writeJson(lsKey('memos'), memos);
    writeJson(lsKey('seeded'), true);
    state.data.messages = messages;
    state.data.tasks = tasks;
    state.data.memos = memos;
  }

  function loadLocal() {
    var msgs = readJson(lsKey('messages'), null);
    if (msgs === null) {
      seedLocal();
    } else {
      state.data.messages = msgs;
      state.data.tasks = readJson(lsKey('tasks'), []);
      state.data.memos = readJson(lsKey('memos'), []);
    }
    state.data.agents = localAgents();
  }

  function localAgents() {
    var defs = global.DOJO_AGENTS || [];
    var saved = readJson(lsKey('agents'), null);
    var savedById = {};
    if (Array.isArray(saved)) saved.forEach(function (a) { savedById[a.agent_id] = a; });

    return defs.map(function (d) {
      var s = savedById[d.agent_id] || {};
      return {
        room_key: state.roomKey,
        agent_id: d.agent_id,
        name: d.name,
        role: d.role,
        role_full: d.role_full || d.role,
        emoji: d.emoji,
        color: d.color,
        areas: d.areas || [],
        cycle: d.cycle,
        status: s.status || d.status || 'online',
        last_active: s.last_active || null
      };
    });
  }

  function persistLocal(kind) {
    writeJson(lsKey(kind), state.data[kind]);
  }

  function broadcast() {
    if (!bc) return;
    try { bc.postMessage({ type: 'changed', at: Date.now() }); } catch (e) { /* 무시 */ }
  }

  /* ── Supabase ────────────────────────────── */
  function loadSdk() {
    return new Promise(function (resolve, reject) {
      if (global.supabase && global.supabase.createClient) return resolve(global.supabase);

      var existing = document.querySelector('script[data-supabase-sdk]');
      if (existing) {
        existing.addEventListener('load', function () { resolve(global.supabase); });
        existing.addEventListener('error', function () { reject(new Error('Supabase SDK를 불러오지 못했습니다.')); });
        return;
      }

      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
      s.async = true;
      s.setAttribute('data-supabase-sdk', '1');
      var timer = setTimeout(function () { reject(new Error('Supabase SDK 응답이 없습니다.')); }, 12000);
      s.onload = function () { clearTimeout(timer); resolve(global.supabase); };
      s.onerror = function () { clearTimeout(timer); reject(new Error('Supabase SDK를 불러오지 못했습니다.')); };
      document.head.appendChild(s);
    });
  }

  function check(res, what) {
    if (res && res.error) {
      var msg = res.error.message || String(res.error);
      throw new Error(what + ' 실패: ' + msg);
    }
    return res ? res.data : null;
  }

  function connectSupabase(url, key) {
    return loadSdk().then(function (sdk) {
      if (!sdk || !sdk.createClient) throw new Error('Supabase SDK 초기화 실패');
      sb = sdk.createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { 'x-room-key': state.roomKey } }
      });
      return fetchAllRemote();
    }).then(function () {
      state.mode = 'live';
      state.message = '실시간 연결';
      subscribeRealtime();
    });
  }

  function fetchAllRemote() {
    return Promise.all([
      sb.from('messages').select('*').eq('room_key', state.roomKey)
        .order('created_at', { ascending: false }).limit(300),
      sb.from('tasks').select('*').eq('room_key', state.roomKey).order('sort_order', { ascending: true }),
      sb.from('memos').select('*').eq('room_key', state.roomKey).order('updated_at', { ascending: false }),
      sb.from('agent_status').select('*').eq('room_key', state.roomKey)
    ]).then(function (results) {
      var msgs = check(results[0], '메시지 불러오기') || [];
      state.data.messages = msgs.slice().reverse();
      state.data.tasks = check(results[1], '작업 불러오기') || [];
      state.data.memos = check(results[2], '메모 불러오기') || [];
      var rows = check(results[3], '비서현황 불러오기') || [];
      state.data.agents = mergeAgents(rows);
    });
  }

  function mergeAgents(rows) {
    var defs = global.DOJO_AGENTS || [];
    var byId = {};
    (rows || []).forEach(function (r) { byId[r.agent_id] = r; });

    var out = defs.map(function (d) {
      var r = byId[d.agent_id] || {};
      return {
        room_key: state.roomKey,
        agent_id: d.agent_id,
        name: d.name,
        role: d.role,
        role_full: d.role_full || d.role,
        emoji: d.emoji,
        color: d.color,
        areas: (r.areas && r.areas.length ? r.areas : d.areas) || [],
        cycle: r.cycle || d.cycle,
        status: r.status || d.status || 'online',
        last_active: r.last_active || null
      };
    });

    // 정의에 없는 비서가 DB에 있으면 뒤에 붙여 준다
    (rows || []).forEach(function (r) {
      var found = false;
      for (var i = 0; i < out.length; i++) if (out[i].agent_id === r.agent_id) found = true;
      if (!found) out.push({
        room_key: state.roomKey, agent_id: r.agent_id, name: r.name || r.agent_id,
        role: r.role || '', role_full: r.role_full || r.role || '', emoji: r.emoji || '🤖',
        color: r.color || '#8B7358', areas: r.areas || [], cycle: r.cycle || '',
        status: r.status || 'online', last_active: r.last_active || null
      });
    });

    return out;
  }

  function subscribeRealtime() {
    if (!sb) return;
    if (channel) { try { sb.removeChannel(channel); } catch (e) {} }

    channel = sb.channel('dojo-room:' + state.roomKey);
    var tables = ['messages', 'tasks', 'memos', 'agent_status'];
    tables.forEach(function (table) {
      channel.on('postgres_changes',
        { event: '*', schema: 'public', table: table, filter: 'room_key=eq.' + state.roomKey },
        function (payload) { applyRemote(table, payload); });
    });

    channel.subscribe(function (status) {
      if (status === 'SUBSCRIBED') {
        state.mode = 'live';
        state.message = '실시간 연결';
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        state.message = '연결 확인 중';
      }
      notify();
    });
  }

  function applyRemote(table, payload) {
    var kind = table === 'agent_status' ? 'agents' : table;
    var list = state.data[kind];
    var row = payload.new;
    var old = payload.old || {};

    if (payload.eventType === 'INSERT') {
      var exists = false;
      for (var i = 0; i < list.length; i++) if (list[i].id === row.id) exists = true;
      if (!exists) {
        list.push(row);
        if (kind === 'messages') sortMessages();
      }
    } else if (payload.eventType === 'UPDATE') {
      for (var j = 0; j < list.length; j++) {
        if (list[j].id === row.id) { list[j] = row; break; }
      }
      if (kind === 'messages') sortMessages();
    } else if (payload.eventType === 'DELETE') {
      state.data[kind] = list.filter(function (r) { return r.id !== old.id; });
    }

    notify();
  }

  function sortMessages() {
    state.data.messages.sort(function (a, b) {
      return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0;
    });
  }

  /* ── 공개 API ────────────────────────────── */
  var Store = {
    init: function () {
      state.settings = loadSettings();
      state.roomKey = state.settings.roomKey;

      if (global.BroadcastChannel) {
        try {
          bc = new global.BroadcastChannel('dojo-room:' + state.roomKey);
          bc.onmessage = function (ev) {
            if (!ev || !ev.data || ev.data.type !== 'changed') return;
            if (state.mode !== 'local') return;
            loadLocal();
            notify();
          };
        } catch (e) { bc = null; }
      }

      var url = (state.settings.supabaseUrl || '').trim();
      var key = (state.settings.supabaseAnonKey || '').trim();

      if (!url || !key) {
        loadLocal();
        state.mode = 'local';
        state.message = '로컬 모드';
        return Promise.resolve(state);
      }

      return connectSupabase(url, key).then(function () {
        return state;
      }).catch(function (err) {
        state.lastError = err && err.message ? err.message : String(err);
        state.mode = 'local';
        state.message = '로컬 모드';
        loadLocal();
        return state;
      });
    },

    state: function () { return state; },
    mode: function () { return state.mode; },
    roomKey: function () { return state.roomKey; },
    settings: function () { return state.settings; },

    messages: function () { return state.data.messages; },
    tasks: function () { return state.data.tasks; },
    memos: function () { return state.data.memos; },
    agents: function () { return state.data.agents; },

    subscribe: function (fn) {
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (f) { return f !== fn; });
      };
    },

    addMessage: function (input) {
      var row = {
        id: uid('m'),
        room_key: state.roomKey,
        room: input.room,
        sender_type: input.sender_type,
        sender_id: input.sender_id,
        sender_name: input.sender_name,
        body: input.body,
        mentions: extractMentions(input.body),
        created_at: nowIso()
      };

      if (state.mode === 'live' && sb) {
        var payload = clone(row);
        delete payload.id; // DB가 만든 id를 그대로 쓴다
        return sb.from('messages').insert(payload).select().single().then(function (res) {
          var saved = check(res, '메시지 보내기');
          if (saved) { state.data.messages.push(saved); sortMessages(); }
          notify();
          return saved;
        });
      }

      state.data.messages.push(row);
      persistLocal('messages');
      broadcast();
      notify();
      return Promise.resolve(row);
    },

    addTask: function (input) {
      var row = {
        id: uid('t'),
        room_key: state.roomKey,
        title: input.title,
        detail: input.detail || '',
        status: input.status || 'waiting',
        assignee: input.assignee || '',
        sort_order: Date.now() % 100000,
        created_at: nowIso(),
        updated_at: nowIso()
      };

      if (state.mode === 'live' && sb) {
        var payload = clone(row);
        delete payload.id;
        return sb.from('tasks').insert(payload).select().single().then(function (res) {
          var saved = check(res, '작업 추가');
          if (saved) state.data.tasks.push(saved);
          notify();
          return saved;
        });
      }

      state.data.tasks.push(row);
      persistLocal('tasks');
      broadcast();
      notify();
      return Promise.resolve(row);
    },

    updateTask: function (id, patch) {
      var body = { updated_at: nowIso() };
      ['title', 'detail', 'status', 'assignee'].forEach(function (k) {
        if (patch[k] !== undefined) body[k] = patch[k];
      });

      if (state.mode === 'live' && sb) {
        return sb.from('tasks').update(body).eq('id', id).eq('room_key', state.roomKey).select().single()
          .then(function (res) {
            var saved = check(res, '작업 수정');
            replaceById('tasks', saved);
            notify();
            return saved;
          });
      }

      var t = findById('tasks', id);
      if (t) {
        for (var k in body) t[k] = body[k];
        persistLocal('tasks');
        broadcast();
        notify();
      }
      return Promise.resolve(t);
    },

    deleteTask: function (id) {
      if (state.mode === 'live' && sb) {
        return sb.from('tasks').delete().eq('id', id).eq('room_key', state.roomKey).then(function (res) {
          check(res, '작업 삭제');
          state.data.tasks = state.data.tasks.filter(function (t) { return t.id !== id; });
          notify();
        });
      }
      state.data.tasks = state.data.tasks.filter(function (t) { return t.id !== id; });
      persistLocal('tasks');
      broadcast();
      notify();
      return Promise.resolve();
    },

    addMemo: function (input) {
      var row = {
        id: uid('n'),
        room_key: state.roomKey,
        category: input.category || 'shared',
        title: input.title,
        body: input.body || '',
        updated_at: nowIso()
      };

      if (state.mode === 'live' && sb) {
        var payload = clone(row);
        delete payload.id;
        return sb.from('memos').insert(payload).select().single().then(function (res) {
          var saved = check(res, '메모 저장');
          if (saved) state.data.memos.unshift(saved);
          notify();
          return saved;
        });
      }

      state.data.memos.unshift(row);
      persistLocal('memos');
      broadcast();
      notify();
      return Promise.resolve(row);
    },

    updateMemo: function (id, patch) {
      var body = { updated_at: nowIso() };
      ['category', 'title', 'body'].forEach(function (k) {
        if (patch[k] !== undefined) body[k] = patch[k];
      });

      if (state.mode === 'live' && sb) {
        return sb.from('memos').update(body).eq('id', id).eq('room_key', state.roomKey).select().single()
          .then(function (res) {
            var saved = check(res, '메모 수정');
            replaceById('memos', saved);
            notify();
            return saved;
          });
      }

      var m = findById('memos', id);
      if (m) {
        for (var k in body) m[k] = body[k];
        persistLocal('memos');
        broadcast();
        notify();
      }
      return Promise.resolve(m);
    },

    deleteMemo: function (id) {
      if (state.mode === 'live' && sb) {
        return sb.from('memos').delete().eq('id', id).eq('room_key', state.roomKey).then(function (res) {
          check(res, '메모 삭제');
          state.data.memos = state.data.memos.filter(function (m) { return m.id !== id; });
          notify();
        });
      }
      state.data.memos = state.data.memos.filter(function (m) { return m.id !== id; });
      persistLocal('memos');
      broadcast();
      notify();
      return Promise.resolve();
    },

    updateAgent: function (agentId, patch) {
      var body = { updated_at: nowIso() };
      ['status', 'cycle', 'areas'].forEach(function (k) {
        if (patch[k] !== undefined) body[k] = patch[k];
      });

      if (state.mode === 'live' && sb) {
        return sb.from('agent_status')
          .upsert({ room_key: state.roomKey, agent_id: agentId, name: agentName(agentId), status: patch.status, cycle: patch.cycle, updated_at: nowIso() },
                  { onConflict: 'room_key,agent_id' })
          .select().single().then(function (res) {
            var saved = check(res, '비서 상태 변경');
            state.data.agents = mergeAgents(state.data.agents);
            notify();
            return saved;
          });
      }

      var a = null;
      state.data.agents.forEach(function (x) { if (x.agent_id === agentId) a = x; });
      if (a) {
        for (var k in body) a[k] = body[k];
        writeJson(lsKey('agents'), state.data.agents);
        broadcast();
        notify();
      }
      return Promise.resolve(a);
    },

    saveSettings: function (patch) {
      var next = saveSettings(patch);
      state.settings = next;
      return next;
    },

    resetLocal: function () {
      if (state.mode === 'live' && sb) {
        return fetchAllRemote().then(function () { notify(); });
      }
      ['messages', 'tasks', 'memos', 'agents', 'seeded'].forEach(function (k) {
        try { global.localStorage.removeItem(lsKey(k)); } catch (e) {}
      });
      loadLocal();
      broadcast();
      notify();
    },

    reload: function () {
      if (state.mode === 'live' && sb) {
        return fetchAllRemote().then(function () { notify(); });
      }
      loadLocal();
      notify();
      return Promise.resolve();
    },

    extractMentions: extractMentions
  };

  function findById(kind, id) {
    var list = state.data[kind];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function replaceById(kind, row) {
    if (!row) return;
    var list = state.data[kind];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === row.id) { list[i] = row; return; }
    }
    list.push(row);
  }

  function agentName(id) {
    var defs = global.DOJO_AGENTS || [];
    for (var i = 0; i < defs.length; i++) if (defs[i].agent_id === id) return defs[i].name;
    return id;
  }

  global.Store = Store;
})(window);
