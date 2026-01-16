// 引入必要的模块
var minimist = require("minimist");

// 解析命令行参数
var argv = minimist(process.argv.slice(2), {
  string: ["port"],
  default: { port: 3000 },
});

var hexColorRegExp = /^\d{8}$/;
var typeRegExp = /^(0|1|2)$/;
var msgMinInterval = 500;
var lastMsgTimestamps = {};

var server = Bun.serve({
  port: argv.port,

  fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === "/") {
      return new Response("OK", {
        headers: { "Content-Type": "text/plain" },
      });
    }
    return new Response("Not Found", { status: 404 });
  },

  websocket: {
    open(ws) {
      var ip = ws.data.ip;
      console.log(`Client connected: ${ip}`);
      ws.subscribe("chat");
    },

    message(ws, message) {
      var ip = ws.data.ip;
      var time = Date.now();

      if (
        lastMsgTimestamps[ip] &&
        time - lastMsgTimestamps[ip] < msgMinInterval
      ) {
        return;
      }

      try {
        message = JSON.parse(message);

        if (
          !hexColorRegExp.test(message.color) ||
          !typeRegExp.test(message.type) ||
          !message.text
        ) {
          return;
        }

        var msg = {
          text: message.text.substring(0, 255),
          color: message.color,
          type: message.type,
        };
      } catch (e) {
        return;
      }

      console.log(msg);
      lastMsgTimestamps[ip] = time;

      var data = JSON.stringify(msg);

      server.publish("chat", data);
    },

    close(ws) {
      var ip = ws.data.ip;
      console.log(`Client disconnected: ${ip}`);
    },
  },
});

setInterval(function () {
  var time = Date.now();
  Object.keys(lastMsgTimestamps).forEach(function (key) {
    if (time - lastMsgTimestamps[key] > msgMinInterval) {
      delete lastMsgTimestamps[key];
    }
  });
}, 5000);

console.log("HTTP and WebSocket server started on port: " + server.port);
