// BaTcH shared Twitch chat listener (read-only, anonymous — no login or token needed).
// Usage: BatchChat.connect('xx_batch_xx', msg => { msg.user, msg.text, msg.isMod, msg.isBroadcaster })
// Test without Twitch: add ?test to the overlay URL and call BatchChat.fake('name', '!rip') in the console.
(function () {
  const BOT_NAMES = ['roadie_gg', 'roadie', 'roadiebot', 'streamelements', 'nightbot', 'streamlabs', 'moobot', 'fossabot', 'sery_bot'];
  let handlers = [];

  function parseTags(raw) {
    const tags = {};
    raw.slice(1).split(';').forEach(p => { const i = p.indexOf('='); tags[p.slice(0, i)] = p.slice(i + 1); });
    return tags;
  }

  function emit(msg) { handlers.forEach(h => { try { h(msg); } catch (e) { console.error(e); } }); }

  function connect(channel, onMessage) {
    handlers.push(onMessage);
    if (window.__batchChatStarted) return;
    window.__batchChatStarted = true;
    channel = channel.toLowerCase();
    let ws, retry = 1000;
    const open = () => {
      ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
      ws.onopen = () => {
        retry = 1000;
        ws.send('CAP REQ :twitch.tv/tags');
        ws.send('PASS SCHMOOPIIE');
        ws.send('NICK justinfan' + Math.floor(10000 + Math.random() * 80000));
        ws.send('JOIN #' + channel);
      };
      ws.onmessage = ev => {
        ev.data.split('\r\n').forEach(line => {
          if (!line) return;
          if (line.startsWith('PING')) { ws.send('PONG :tmi.twitch.tv'); return; }
          const m = line.match(/^(@\S+ )?:(\w+)!\S+ PRIVMSG #\w+ :(.*)$/);
          if (!m) return;
          const tags = m[1] ? parseTags(m[1].trim()) : {};
          const login = m[2].toLowerCase();
          const badges = tags.badges || '';
          emit({
            user: tags['display-name'] || m[2],
            login,
            text: m[3].trim(),
            isBroadcaster: badges.includes('broadcaster/') || login === channel,
            isMod: badges.includes('moderator/') || badges.includes('broadcaster/') || login === channel,
            isBot: BOT_NAMES.includes(login)
          });
        });
      };
      ws.onclose = () => { setTimeout(open, retry); retry = Math.min(retry * 2, 30000); };
    };
    open();
  }

  function fake(user, text, opts = {}) {
    emit(Object.assign({ user, login: user.toLowerCase(), text, isMod: false, isBroadcaster: false, isBot: false }, opts));
  }

  window.BatchChat = { connect, fake };
})();
