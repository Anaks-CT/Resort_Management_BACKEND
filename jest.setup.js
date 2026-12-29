// The Razorpay client refuses to be constructed without credentials, and the
// adapter module builds one at import time. Tests never reach the network, so a
// placeholder pair is enough to let the modules load.
process.env.RAZORPAY_KEY = process.env.RAZORPAY_KEY || "rzp_test_placeholder";
process.env.RAZORPAY_SECRET = process.env.RAZORPAY_SECRET || "rzp_test_placeholder_secret";
