// 直接请求 https://m.asy315.vip/query/open，不再经过 /api/ 下的中间层。
// index 和签名算法都在这份前端代码里，跟旧 COYOTE 页的 bundle 一样是公开的。
const COMPANY = 'PAULISTINHA';
const PROVIDER_URL = 'https://m.asy315.vip/query/open';
const PROVIDER_INDEX = 'OvKor22118uH4kN';
const MAX_QUERY_TIMES = 5;

const STATES = {
  idle: {
    title: 'Consulta de autenticidade',
    message: 'Digite o código de segurança para validar o produto.',
  },
  loading: {
    title: 'Consultando central de autenticação...',
    message: 'Aguarde alguns instantes enquanto validamos o código informado.',
  },
  authentic: {
    title: 'Verificação de Autenticidade Concluída. 100% Genuíno!',
    message: '',
  },
  expired: {
    title: 'Atenção, o código expirou!',
    message: 'Este código ultrapassou o limite de verificações.',
  },
  invalid: {
    title: 'Não foi possível validar o código informado',
    message: 'Confira os números da etiqueta e tente novamente.',
  },
  notfound: {
    title: 'Código não encontrado',
    message: 'Este código não consta na base do fabricante. Confira a etiqueta.',
  },
  error: {
    title: 'Não foi possível verificar agora',
    message: 'A central de autenticação não respondeu corretamente. Tente novamente em instantes.',
  },
};

const els = {
  page: document.getElementById('page'),
  title: document.getElementById('status-title'),
  message: document.getElementById('status-message'),
  code: document.getElementById('value-code'),
  company: document.getElementById('value-company'),
  first: document.getElementById('value-first'),
  remaining: document.getElementById('value-remaining'),
  serial: document.getElementById('value-serial'),
};

let state = 'idle';
let result = null;
let currentCode = '';

function digits(value) {
  return String(value || '').replace(/\D/g, '');
}

// 二维码直接打开 /anti-fake-query2?<código>，取 URL 里第一段 10 位以上的数字
function codeFromUrl() {
  const haystack = `${location.pathname} ${location.search} ${location.hash}`;
  const match = haystack.match(/\d{10,}/);
  return match ? match[0] : '';
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  // 设计图上写的是「mês, dia, ano 10:18 am/pm」，就是 en-US 的顺序，别改成 pt-BR
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function randomString(length = 8) {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < length; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

// 服务商签名要 MD5，浏览器没有原生实现，这里用标准实现
function md5(input) {
  const add = (a, b) => {
    const n = (a & 0xffff) + (b & 0xffff);
    return ((a >> 16) + (b >> 16) + (n >> 16) << 16) | (n & 0xffff);
  };
  const rol = (n, c) => (n << c) | (n >>> (32 - c));
  const cmn = (q, a, b, x, s, t) => add(rol(add(add(a, q), add(x, t)), s), b);
  const ff = (a, b, c, d, x, s, t) => cmn((b & c) | (~b & d), a, b, x, s, t);
  const gg = (a, b, c, d, x, s, t) => cmn((b & d) | (c & ~d), a, b, x, s, t);
  const hh = (a, b, c, d, x, s, t) => cmn(b ^ c ^ d, a, b, x, s, t);
  const ii = (a, b, c, d, x, s, t) => cmn(c ^ (b | ~d), a, b, x, s, t);

  const words = [];
  const bytes = unescape(encodeURIComponent(String(input))).split('').map((c) => c.charCodeAt(0));
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 0; i < 8; i += 1) bytes.push(Math.floor(bitLen / 2 ** (i * 8)) & 0xff);
  for (let i = 0; i < bytes.length; i += 4) {
    words.push(bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24));
  }

  let a = 0x67452301;
  let b = 0xefcdab89;
  let c = 0x98badcfe;
  let d = 0x10325476;
  for (let i = 0; i < words.length; i += 16) {
    const [oa, ob, oc, od] = [a, b, c, d];
    const w = (k) => words[i + k];
    const st = (k) => Math.floor(Math.abs(Math.sin(k + 1)) * 4294967296) | 0;
    a = ff(a, b, c, d, w(0), 7, st(0));
    d = ff(d, a, b, c, w(1), 12, st(1));
    c = ff(c, d, a, b, w(2), 17, st(2));
    b = ff(b, c, d, a, w(3), 22, st(3));
    a = ff(a, b, c, d, w(4), 7, st(4));
    d = ff(d, a, b, c, w(5), 12, st(5));
    c = ff(c, d, a, b, w(6), 17, st(6));
    b = ff(b, c, d, a, w(7), 22, st(7));
    a = ff(a, b, c, d, w(8), 7, st(8));
    d = ff(d, a, b, c, w(9), 12, st(9));
    c = ff(c, d, a, b, w(10), 17, st(10));
    b = ff(b, c, d, a, w(11), 22, st(11));
    a = ff(a, b, c, d, w(12), 7, st(12));
    d = ff(d, a, b, c, w(13), 12, st(13));
    c = ff(c, d, a, b, w(14), 17, st(14));
    b = ff(b, c, d, a, w(15), 22, st(15));
    a = gg(a, b, c, d, w(1), 5, st(16));
    d = gg(d, a, b, c, w(6), 9, st(17));
    c = gg(c, d, a, b, w(11), 14, st(18));
    b = gg(b, c, d, a, w(0), 20, st(19));
    a = gg(a, b, c, d, w(5), 5, st(20));
    d = gg(d, a, b, c, w(10), 9, st(21));
    c = gg(c, d, a, b, w(15), 14, st(22));
    b = gg(b, c, d, a, w(4), 20, st(23));
    a = gg(a, b, c, d, w(9), 5, st(24));
    d = gg(d, a, b, c, w(14), 9, st(25));
    c = gg(c, d, a, b, w(3), 14, st(26));
    b = gg(b, c, d, a, w(8), 20, st(27));
    a = gg(a, b, c, d, w(13), 5, st(28));
    d = gg(d, a, b, c, w(2), 9, st(29));
    c = gg(c, d, a, b, w(7), 14, st(30));
    b = gg(b, c, d, a, w(12), 20, st(31));
    a = hh(a, b, c, d, w(5), 4, st(32));
    d = hh(d, a, b, c, w(8), 11, st(33));
    c = hh(c, d, a, b, w(11), 16, st(34));
    b = hh(b, c, d, a, w(14), 23, st(35));
    a = hh(a, b, c, d, w(1), 4, st(36));
    d = hh(d, a, b, c, w(4), 11, st(37));
    c = hh(c, d, a, b, w(7), 16, st(38));
    b = hh(b, c, d, a, w(10), 23, st(39));
    a = hh(a, b, c, d, w(13), 4, st(40));
    d = hh(d, a, b, c, w(0), 11, st(41));
    c = hh(c, d, a, b, w(3), 16, st(42));
    b = hh(b, c, d, a, w(6), 23, st(43));
    a = hh(a, b, c, d, w(9), 4, st(44));
    d = hh(d, a, b, c, w(12), 11, st(45));
    c = hh(c, d, a, b, w(15), 16, st(46));
    b = hh(b, c, d, a, w(2), 23, st(47));
    a = ii(a, b, c, d, w(0), 6, st(48));
    d = ii(d, a, b, c, w(7), 10, st(49));
    c = ii(c, d, a, b, w(14), 15, st(50));
    b = ii(b, c, d, a, w(5), 21, st(51));
    a = ii(a, b, c, d, w(12), 6, st(52));
    d = ii(d, a, b, c, w(3), 10, st(53));
    c = ii(c, d, a, b, w(10), 15, st(54));
    b = ii(b, c, d, a, w(1), 21, st(55));
    a = ii(a, b, c, d, w(8), 6, st(56));
    d = ii(d, a, b, c, w(15), 10, st(57));
    c = ii(c, d, a, b, w(6), 15, st(58));
    b = ii(b, c, d, a, w(13), 21, st(59));
    a = ii(a, b, c, d, w(4), 6, st(60));
    d = ii(d, a, b, c, w(11), 10, st(61));
    c = ii(c, d, a, b, w(2), 15, st(62));
    b = ii(b, c, d, a, w(9), 21, st(63));
    a = add(a, oa);
    b = add(b, ob);
    c = add(c, oc);
    d = add(d, od);
  }
  const hex = (n) => {
    let out = '';
    for (let i = 0; i < 4; i += 1) out += ((n >>> (i * 8)) & 0xff).toString(16).padStart(2, '0');
    return out;
  };
  return hex(a) + hex(b) + hex(c) + hex(d);
}

// 拿不到定位就用 0，别让权限弹窗挡住查询
function getLocation() {
  if (!navigator.geolocation) return Promise.resolve({ latitude: '0', longitude: '0' });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: String(pos.coords.latitude), longitude: String(pos.coords.longitude) }),
      () => resolve({ latitude: '0', longitude: '0' }),
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 },
    );
  });
}

function render() {
  const copy = STATES[state] || STATES.idle;
  els.page.className = `page status-${state}`;
  els.title.textContent = copy.title;
  els.message.textContent = copy.message;

  els.code.textContent = result?.code || (state === 'loading' ? currentCode || 'Consultando...' : '—');
  els.company.textContent = COMPANY;
  els.first.textContent = result ? formatDate(result.firstTime) : '—';
  els.remaining.textContent = result ? String(result.remaining) : '—';
  els.serial.textContent = result?.serial || (state === 'expired' ? 'Bloqueado' : '—');
}

async function query(rawCode) {
  const code = digits(rawCode);
  currentCode = code;
  result = null;

  if (code.length < 10) {
    state = 'invalid';
    render();
    return;
  }

  state = 'loading';
  render();

  const position = await getLocation();
  const noncestr = randomString(8);
  const timestamp = Date.now();
  const sign = md5(`data${code}noncestr${noncestr}index${PROVIDER_INDEX}timestamp${timestamp}`);

  const url = new URL(PROVIDER_URL);
  url.searchParams.set('data', code);
  url.searchParams.set('sign', sign);

  let payload;
  try {
    const response = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      headers: {
        index: PROVIDER_INDEX,
        noncestr,
        timestamp: String(timestamp),
        // 浏览器拿不到自己的公网 IP，服务端看 TCP 来源就行
        ip: '0.0.0.0',
        longitude: position.longitude,
        latitude: position.latitude,
      },
    });
    payload = await response.json();
  } catch {
    state = 'error';
    render();
    return;
  }

  const status = Number(payload?.status);
  const data = payload?.data || {};
  const queryTimes = Number(data.queryTimes);
  // 正常码的响应里根本没有 isFind 字段，只有查不到时才带 isFind: "false"。
  // 所以不能要求 isFind 为 true，只能排除明确的 false，再用几个必填字段兜底。
  const confirmed =
    status === 200 &&
    data.isFind !== false &&
    data.isFind !== 'false' &&
    Number.isFinite(queryTimes) &&
    queryTimes >= 0 &&
    String(data.companyName || '').trim() !== '' &&
    String(data.serial || '').trim() !== '';

  if (status === 10227) {
    // 码不在库里
    state = 'notfound';
  } else if (!confirmed) {
    // 10222/10223 是签名或 index 不对，其余是上游异常，都别显示成"码无效"
    state = 'error';
  } else {
    const expired = queryTimes > MAX_QUERY_TIMES;
    result = {
      code,
      firstTime: data.firstTime || null,
      queryTimes,
      remaining: Math.max(0, MAX_QUERY_TIMES - queryTimes),
      serial: expired ? '' : data.serial || '',
    };
    state = expired ? 'expired' : 'authentic';
  }
  render();
}

const initial = codeFromUrl();
if (initial) {
  currentCode = digits(initial);
  render();
  query(initial);
} else {
  render();
}
