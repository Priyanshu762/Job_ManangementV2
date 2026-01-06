const express = require("express");
const router = express.Router();


router.get("/ping", (req, res) => {
  res.json({ message: "Pong from test route!" });
});

router.get("/interval", (req, res) => {
    console.log('====================================');
    console.log("");
    console.log('====================================');
  res.json({ message: "Interval test successful at " + new Date().toISOString() });
});

router.get("/cron", (req, res) => {
  res.json({ message: "Cron test successful at " + new Date().toISOString() });
}
);
router.get("/immediate", (req, res) => {
  res.json({ message: "Immediate test successful at " + new Date().toISOString() });
});

module.exports = router;