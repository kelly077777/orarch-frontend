import { useEffect, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WET = ['Rain', 'Drizzle', 'Thunderstorm', 'Snow'];

function authOpts() {
  let token = '';
  try { token = localStorage.getItem('orarch_token') || ''; } catch (e) {}
  return { headers: { Authorization: 'Bearer ' + token } };
}

function localParts(dt, offset) {
  const d = new Date((dt + offset) * 1000);
  const key = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  return { key: key, hour: d.getUTCHours(), dow: d.getUTCDay() };
}

function buildDays(fc) {
  const offset = fc.city && typeof fc.city.timezone === 'number' ? fc.city.timezone : 0;
  const todayKey = localParts(Math.floor(Date.now() / 1000), offset).key;
  const map = new Map();
  fc.list.forEach(function (it) {
    const p = localParts(it.dt, offset);
    if (!map.has(p.key)) map.set(p.key, { key: p.key, dow: p.dow, items: [] });
    const w = it.weather && it.weather[0] ? it.weather[0] : {};
    map.get(p.key).items.push({
      hour: p.hour,
      temp: it.main.temp,
      pop: Math.round((it.pop || 0) * 100),
      rain: (it.rain && it.rain['3h'] ? it.rain['3h'] : 0) + (it.snow && it.snow['3h'] ? it.snow['3h'] : 0),
      wind: Math.round((it.wind ? it.wind.speed : 0) * 3.6),
      humidity: it.main.humidity,
      icon: w.icon || '01d',
      desc: w.description || '',
      main: w.main || ''
    });
  });
  const days = Array.from(map.values()).map(function (d) {
    const temps = d.items.map(function (i) { return i.temp; });
    const mid = d.items.reduce(function (a, b) { return Math.abs(b.hour - 12) < Math.abs(a.hour - 12) ? b : a; });
    const wet = d.items.filter(function (i) { return WET.indexOf(i.main) >= 0 && i.pop >= 40; });
    const rep = wet.length ? wet.reduce(function (a, b) { return b.pop > a.pop ? b : a; }) : mid;
    return {
      key: d.key,
      dow: d.dow,
      items: d.items,
      hi: Math.round(Math.max.apply(null, temps)),
      lo: Math.round(Math.min.apply(null, temps)),
      pop: Math.max.apply(null, d.items.map(function (i) { return i.pop; })),
      mm: Math.round(d.items.reduce(function (s, i) { return s + i.rain; }, 0) * 10) / 10,
      windMax: Math.max.apply(null, d.items.map(function (i) { return i.wind; })),
      icon: rep.icon.replace('n', 'd'),
      desc: rep.desc
    };
  });
  return { days: days, todayKey: todayKey };
}

function outlook(days, todayKey, tr) {
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    for (let j = 0; j < d.items.length; j++) {
      const it = d.items[j];
      if (it.pop >= 40 && it.rain > 0) {
        const label = d.key === todayKey ? tr('today') : DAY_NAMES[d.dow];
        return { wet: true, text: tr('Precipitation likely') + ' ' + label + ' ' + String(it.hour).padStart(2, '0') + ':00 (' + it.pop + '%)' };
      }
    }
  }
  return { wet: false, text: tr('No rain expected in the next 5 days') };
}

function Chart({ items, tab }) {
  const W = 640, H = 170, L = 28, R = 28, T = 30, B = 30;
  const n = items.length;
  if (!n) return null;
  const px = function (i) { return n === 1 ? W / 2 : L + i * (W - L - R) / (n - 1); };
  const vals = items.map(function (i) { return tab === 'rain' ? i.pop : tab === 'wind' ? i.wind : Math.round(i.temp); });
  const color = tab === 'rain' ? '#2563eb' : tab === 'wind' ? '#0d9488' : '#f59e0b';
  const fill = tab === 'rain' ? '#dbeafe' : tab === 'wind' ? '#ccfbf1' : '#fef3c7';
  let lo = tab === 'temp' ? Math.min.apply(null, vals) - 1 : 0;
  let hi = tab === 'rain' ? 100 : Math.max.apply(null, vals) + 1;
  if (hi <= lo) hi = lo + 1;
  const base = H - B;
  const py = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
  let body;
  if (tab === 'rain') {
    const bw = Math.min(34, ((W - L - R) / n) * 0.6);
    body = items.map(function (it, i) {
      return (
        <g key={i}>
          <rect x={px(i) - bw / 2} y={py(it.pop)} width={bw} height={Math.max(base - py(it.pop), 1)} rx="3" fill={color} opacity="0.85" />
          <text x={px(i)} y={py(it.pop) - 6} textAnchor="middle" fontSize="11" fill="#475569">{it.pop + '%'}</text>
        </g>
      );
    });
  } else {
    const pts = items.map(function (it, i) { return px(i) + ',' + py(vals[i]); });
    const area = 'M' + px(0) + ',' + base + ' L' + pts.join(' L') + ' L' + px(n - 1) + ',' + base + ' Z';
    body = (
      <g>
        <path d={area} fill={fill} />
        <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        {items.map(function (it, i) {
          return (
            <g key={i}>
              <circle cx={px(i)} cy={py(vals[i])} r="3.5" fill={color} />
              <text x={px(i)} y={py(vals[i]) - 9} textAnchor="middle" fontSize="11" fill="#475569">{tab === 'wind' ? vals[i] : vals[i] + '°'}</text>
            </g>
          );
        })}
      </g>
    );
  }
  return (
    <svg viewBox={'0 0 ' + W + ' ' + H} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <line x1={L} y1={base} x2={W - R} y2={base} stroke="#e5e7eb" />
      {body}
      {items.map(function (it, i) {
        return <text key={i} x={px(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#94a3b8">{String(it.hour).padStart(2, '0') + ':00'}</text>;
      })}
    </svg>
  );
}

const card = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 20 };

export default function WeatherPanel({ location, t }) {
  const tr = typeof t === 'function' ? t : function (s) { return s; };
  const [state, setState] = useState({ status: 'idle' });
  const [tab, setTab] = useState('temp');
  const [dayKey, setDayKey] = useState(null);

  useEffect(function () {
    if (!location) { setState({ status: 'empty' }); return undefined; }
    let alive = true;
    setState({ status: 'loading' });
    const q = encodeURIComponent(location);
    const o = authOpts();
    Promise.all([
      fetch(API + '/weather?type=current&q=' + q, o).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(API + '/weather?type=forecast&q=' + q, o).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      if (!alive) return;
      const cur = res[0] && res[0].main ? res[0] : null;
      const fc = res[1] && res[1].list && res[1].list.length ? res[1] : null;
      if (!cur && !fc) { setState({ status: 'error' }); return; }
      const built = fc ? buildDays(fc) : { days: [], todayKey: '' };
      setState({ status: 'ok', current: cur, days: built.days, todayKey: built.todayKey, city: (fc && fc.city && fc.city.name) || (cur && cur.name) || location });
      setDayKey(built.days.length ? built.days[0].key : null);
    });
    return function () { alive = false; };
  }, [location]);

  const head = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
      <span style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{tr('Weather')}</span>
      {location ? <span style={{ fontSize: 13, color: '#64748b' }}>{'· ' + (state.city || location)}</span> : null}
    </div>
  );

  if (state.status === 'empty') {
    return <div style={card}>{head}<div style={{ fontSize: 13, color: '#64748b' }}>{tr('Choose a location for this project to see the weather.')}</div></div>;
  }
  if (state.status === 'loading' || state.status === 'idle') {
    return <div style={card}>{head}<div style={{ fontSize: 13, color: '#94a3b8' }}>{tr('Loading weather...')}</div></div>;
  }
  if (state.status === 'error') {
    return <div style={card}>{head}<div style={{ fontSize: 13, color: '#64748b' }}>{tr('Weather unavailable for this location. Choose a city from the list in Edit project.')}</div></div>;
  }

  const cur = state.current;
  const days = state.days;
  const day = days.find(function (d) { return d.key === dayKey; }) || days[0];
  const out = days.length ? outlook(days, state.todayKey, tr) : null;
  const tabBtn = function (id, label) {
    const on = tab === id;
    return (
      <button key={id} onClick={function () { setTab(id); }} style={{ padding: '6px 14px', border: 'none', borderBottom: on ? '2px solid #2563eb' : '2px solid transparent', background: 'none', color: on ? '#2563eb' : '#64748b', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{label}</button>
    );
  };

  return (
    <div style={card}>
      {head}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center', marginBottom: 14 }}>
        {cur ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src={'https://openweathermap.org/img/wn/' + cur.weather[0].icon + '@2x.png'} alt="" style={{ width: 64, height: 64 }} />
            <div>
              <div style={{ fontSize: 34, fontWeight: 700, color: '#0f172a', lineHeight: 1 }}>{Math.round(cur.main.temp) + '°C'}</div>
              <div style={{ fontSize: 13, color: '#64748b', textTransform: 'capitalize', marginTop: 4 }}>{cur.weather[0].description}</div>
            </div>
          </div>
        ) : null}
        {cur ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 12, color: '#64748b' }}>
            <div>{tr('Feels like')}<div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>{Math.round(cur.main.feels_like) + '°C'}</div></div>
            <div>{tr('Humidity')}<div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>{cur.main.humidity + '%'}</div></div>
            <div>{tr('Wind')}<div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>{Math.round((cur.wind ? cur.wind.speed : 0) * 3.6) + ' km/h'}</div></div>
            <div>{tr('Pressure')}<div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>{cur.main.pressure + ' hPa'}</div></div>
          </div>
        ) : null}
        {out ? (
          <div style={{ marginLeft: 'auto', padding: '8px 14px', borderRadius: 10, background: out.wet ? '#dbeafe' : '#ecfdf5', color: out.wet ? '#1d4ed8' : '#047857', fontSize: 13, fontWeight: 600 }}>
            {(out.wet ? '🌧 ' : '☀ ') + out.text}
          </div>
        ) : null}
      </div>

      {days.length ? (
        <div>
          <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid #e5e7eb', marginBottom: 8 }}>
            {tabBtn('temp', tr('Temperature'))}
            {tabBtn('rain', tr('Precipitation'))}
            {tabBtn('wind', tr('Wind'))}
          </div>
          {day ? <Chart items={day.items} tab={tab} /> : null}
          {day ? (
            <div style={{ fontSize: 12, color: '#64748b', margin: '4px 0 12px', textTransform: 'capitalize' }}>
              {day.desc + ' · ' + tr('Chance of rain') + ' ' + day.pop + '%' + (day.mm > 0 ? ' · ' + day.mm + ' mm' : '') + ' · ' + tr('Wind up to') + ' ' + day.windMax + ' km/h'}
            </div>
          ) : null}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {days.map(function (d) {
              const on = day && d.key === day.key;
              return (
                <button key={d.key} onClick={function () { setDayKey(d.key); }} style={{ flex: '1 1 84px', minWidth: 84, padding: '8px 6px', border: on ? '1.5px solid #2563eb' : '1.5px solid #e5e7eb', borderRadius: 10, background: on ? '#eff6ff' : '#fff', cursor: 'pointer', textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>{d.key === state.todayKey ? tr('Today') : DAY_NAMES[d.dow]}</div>
                  <img src={'https://openweathermap.org/img/wn/' + d.icon + '.png'} alt="" style={{ width: 38, height: 38 }} />
                  <div style={{ fontSize: 12, color: '#0f172a' }}>{d.hi + '° '}<span style={{ color: '#94a3b8' }}>{d.lo + '°'}</span></div>
                  <div style={{ fontSize: 11, color: d.pop >= 40 ? '#2563eb' : '#94a3b8', fontWeight: 600 }}>{'💧 ' + d.pop + '%'}</div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
