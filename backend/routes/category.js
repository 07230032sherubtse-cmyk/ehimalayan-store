const router = require('express').Router();
const { protect, seller } = require('../middleware/auth');
let categories = ['Handicrafts', 'Textiles', 'Jewelry']; // In real app: use DB

router.use(protect, seller);

router.get('/', (req, res) => res.json(categories));
router.post('/', (req, res) => {
  const { name } = req.body;
  if (categories.includes(name)) return res.status(400).json({ msg: 'Exists' });
  categories.push(name);
  res.json(categories);
});

module.exports = router;