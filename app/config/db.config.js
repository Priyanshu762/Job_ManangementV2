const mongoose = require("mongoose");
const config = require("config");

const schoolDB_conn_string = config.get("schoolDB");
const marketDB_conn_string = config.get("marketDB");
const smsDB_conn_string = config.get("smsDB");
const biometrictDB_conn_string = config.get("biometrictDB");
const cronJobDB_conn_string = config.get("cronJobDB");

console.log("***** In db.config.js file ***");

mongoose.connect(schoolDB_conn_string, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// CONNECTION EVENTS
// When successfully connected
mongoose.connection.on("connected", function () {
  console.log("MongoDB is connected...");
});

// If the connection throws an error
mongoose.connection.on("error", function (err) {
  console.log("Mongoose default connection error: " + err);
});

// When the connection is disconnected
mongoose.connection.on("disconnected", function () {
  console.log("Mongoose default connection disconnected");
});

// If the Node process ends, close the Mongoose connection
process.on("SIGINT", function () {
  mongoose.connection.close(function () {
    console.log(
      "Mongoose default connection disconnected through app termination"
    );
    process.exit(0);
  });
});
mongoose.marketDB = mongoose.createConnection(marketDB_conn_string, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

mongoose.biometrictDB = mongoose.createConnection(biometrictDB_conn_string, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

mongoose.smsDB = mongoose.createConnection(smsDB_conn_string, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});
mongoose.cronJobDB = mongoose.createConnection(cronJobDB_conn_string, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

module.exports = mongoose;
