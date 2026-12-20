(function () {
  'use strict';

  var ROOMS = [
    { id: 'classic', name: 'Classic', size: 24, beds: 'Queen bed', sleeps: 2, price: 5200, breakfast: false, view: 'Courtyard view',
      features: ['Rain shower', 'Work desk', 'Filter coffee station', 'Blackout curtains'], tone: ['#D9E4DE', '#6C8F88'] },
    { id: 'deluxe', name: 'Deluxe', size: 32, beds: 'King or twin beds', sleeps: 3, price: 7200, breakfast: true, view: 'Harbour glimpse',
      features: ['Breakfast included', 'Bathtub', 'Reading nook', 'Extra bed on request'], tone: ['#C7DAD7', '#44727C'] },
    { id: 'harbour', name: 'Harbour Suite', size: 46, beds: 'King bed and sofa bed', sleeps: 4, price: 11800, breakfast: true, view: 'Full harbour view',
      features: ['Breakfast included', 'Private balcony', 'Separate sitting room', 'Evening tea service'], tone: ['#F0E6CF', '#B88A3E'] },
    { id: 'solo', name: 'Single', size: 18, beds: 'Single bed', sleeps: 1, price: 3600, breakfast: false, view: 'Courtyard view',
      features: ['Work desk', 'Rain shower', 'Quiet side of the hotel', 'Filter coffee station'], tone: ['#E2E8E4', '#7E9AA6'] }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var checkin = $('checkin'), checkout = $('checkout'), guests = $('guests'), roomSelect = $('roomSelect');
  var notice = $('bookingNotice'), reserveBtn = $('reserveBtn');
  var dialog = $('dialog'), guestForm = $('guestForm'), done = $('done');
  var state = { roomId: 'deluxe', quote: null };

  var inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  var dateFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  function iso(d) {
    var m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function room(id) { return ROOMS.filter(function (r) { return r.id === id; })[0]; }

  // Indian hotel GST: 12% for room tariff up to 7,500 per night, 18% above that
  function gstRate(price) { return price <= 7500 ? 0.12 : 0.18; }

  function setup() {
    var today = new Date(); today.setHours(0, 0, 0, 0);
    checkin.min = iso(today);
    checkin.value = iso(addDays(today, 7));
    checkout.min = iso(addDays(today, 8));
    checkout.value = iso(addDays(today, 9));

    ROOMS.forEach(function (r) {
      var o = document.createElement('option');
      o.value = r.id; o.textContent = r.name + ' · ' + inr.format(r.price);
      roomSelect.appendChild(o);
    });
    roomSelect.value = state.roomId;
    renderRooms();
    update();
  }

  function viewSvg(tone) {
    return '<svg viewBox="0 0 360 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="360" height="200" fill="' + tone[0] + '"/>' +
      '<rect y="120" width="360" height="80" fill="' + tone[1] + '"/>' +
      '<circle cx="270" cy="84" r="24" fill="#F6F7F4" fill-opacity=".85"/>' +
      '<path d="M0 142h360M0 160h360M0 180h360" stroke="#F6F7F4" stroke-opacity=".35" stroke-width="2" stroke-dasharray="40 20"/>' +
      '<path d="M60 120V40h70v80M95 40v80M60 80h70" fill="none" stroke="#10283A" stroke-width="3"/></svg>';
  }

  function renderRooms() {
    var g = +guests.value;
    var list = $('roomList');
    list.innerHTML = '';
    var fitCount = 0;
    ROOMS.forEach(function (r) {
      var fits = r.sleeps >= g;
      if (fits) fitCount++;
      var el = document.createElement('article');
      el.className = 'room' + (r.id === state.roomId ? ' selected' : '') + (fits ? '' : ' unfit');
      el.innerHTML =
        '<div class="room-view">' + viewSvg(r.tone) + '</div>' +
        '<div><h3></h3><p class="meta"></p><ul></ul></div>' +
        '<div class="room-buy"><div class="price"></div><button type="button" class="btn"></button></div>';
      el.querySelector('h3').textContent = r.name;
      el.querySelector('.meta').textContent = r.size + ' m², ' + r.beds + ', sleeps ' + r.sleeps + '. ' + r.view + '.';
      var ul = el.querySelector('ul');
      r.features.forEach(function (f) { var li = document.createElement('li'); li.textContent = f; ul.appendChild(li); });
      el.querySelector('.price').innerHTML = inr.format(r.price) + '<small>per night, before tax</small>';
      var b = el.querySelector('button');
      b.textContent = r.id === state.roomId ? 'Selected' : (fits ? 'Select ' + r.name : 'Sleeps ' + r.sleeps);
      b.disabled = !fits || r.id === state.roomId;
      b.addEventListener('click', function () {
        state.roomId = r.id; roomSelect.value = r.id; renderRooms(); update();
        document.getElementById('book').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      list.appendChild(el);
    });
    $('roomsHint').textContent = 'Showing rooms for ' + g + (g === 1 ? ' guest.' : ' guests.');
  }

  function showNotice(msg) { notice.textContent = msg; notice.hidden = !msg; }

  function update() {
    state.roomId = roomSelect.value;
    var r = room(state.roomId), g = +guests.value;
    var ci = checkin.value, co = checkout.value;
    state.quote = null;
    checkin.removeAttribute('aria-invalid'); checkout.removeAttribute('aria-invalid');

    // keep check-out after check-in
    if (ci) {
      var minOut = iso(addDays(parse(ci), 1));
      checkout.min = minOut;
      if (co && co < minOut) { checkout.value = minOut; co = minOut; }
    }

    $('sumRoom').textContent = r.name;
    var msg = '';
    if (!ci || !co) {
      msg = 'Choose both dates to see the price.';
    } else if (g > r.sleeps) {
      msg = r.name + ' sleeps ' + r.sleeps + '. Choose a larger room for ' + g + ' guests.';
      roomSelect.setAttribute('aria-invalid', 'true');
    } else {
      roomSelect.removeAttribute('aria-invalid');
    }
    if (g <= r.sleeps) roomSelect.removeAttribute('aria-invalid');

    if (msg) {
      showNotice(msg);
      $('sumNights').textContent = '–'; $('sumSub').textContent = '–'; $('sumGst').textContent = '–'; $('sumTotal').textContent = '–';
      reserveBtn.disabled = true;
      renderRooms();
      return;
    }
    showNotice('');
    var nights = Math.round((parse(co) - parse(ci)) / 86400000);
    var sub = nights * r.price, rate = gstRate(r.price), gst = Math.round(sub * rate), total = sub + gst;
    state.quote = { room: r, nights: nights, sub: sub, rate: rate, gst: gst, total: total, ci: ci, co: co, guests: g };
    $('sumNights').textContent = nights + (nights === 1 ? ' night' : ' nights');
    $('sumSub').textContent = inr.format(sub);
    $('sumGstLabel').textContent = 'GST (' + Math.round(rate * 100) + '%)';
    $('sumGst').textContent = inr.format(gst);
    $('sumTotal').textContent = inr.format(total);
    reserveBtn.disabled = false;
    renderRooms();
  }

  [checkin, checkout, guests, roomSelect].forEach(function (el) { el.addEventListener('change', update); });

  $('book').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!state.quote) { update(); return; }
    var q = state.quote;
    $('dialogSub').textContent = q.room.name + ', ' + dateFmt.format(parse(q.ci)) + ' to ' + dateFmt.format(parse(q.co)) +
      ', ' + q.guests + (q.guests === 1 ? ' guest' : ' guests') + '. Total ' + inr.format(q.total) + '.';
    guestForm.hidden = false; done.hidden = true; $('formNotice').hidden = true;
    ['gName', 'gEmail', 'gPhone'].forEach(function (id) { $(id).removeAttribute('aria-invalid'); });
    dialog.showModal();
    $('gName').focus();
  });

  $('cancelBtn').addEventListener('click', function () { dialog.close(); });
  $('closeBtn').addEventListener('click', function () { dialog.close(); });

  guestForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('gName'), email = $('gEmail'), phone = $('gPhone');
    var bad = [];
    if (name.value.trim().length < 2) bad.push([name, 'Enter your full name.']);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim())) bad.push([email, 'Enter an email address like name@example.com.']);
    if (phone.value.replace(/\D/g, '').length < 8) bad.push([phone, 'Enter a phone number with at least 8 digits.']);
    [name, email, phone].forEach(function (f) { f.removeAttribute('aria-invalid'); });
    if (bad.length) {
      bad.forEach(function (b) { b[0].setAttribute('aria-invalid', 'true'); });
      $('formNotice').textContent = bad[0][1]; $('formNotice').hidden = false; bad[0][0].focus();
      return;
    }
    var q = state.quote;
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = 'HH-';
    for (var i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    $('refCode').textContent = code;
    $('doneText').textContent = name.value.trim() + ', your ' + q.room.name + ' is held from ' + dateFmt.format(parse(q.ci)) +
      ' for ' + q.nights + (q.nights === 1 ? ' night' : ' nights') + '. Total ' + inr.format(q.total) + ', payable at the hotel.';
    guestForm.hidden = true; done.hidden = false;
  });

  setup();
})();
