# Resort Management Project - Backend

A MERN Stack resort booking web application, featuring a user-friendly interface that allows users to effortlessly book rooms from a diverse selection of resorts which offers a wide range of room types and packages to cater to individual preferences. The application efficiently manages multiple resorts, each with its assigned managers.

---

## SOLID review and refactor of the booking flow (December 2026)

This fork exists to answer one question: **where does this codebase break the SOLID
principles, and what does the fix look like?** The work is confined to the booking flow
(route → controller → service → repository → model) plus the wiring around it. No feature
was added, removed or renamed, and the pricing and booking behaviour is the same before and
after. Everything below refers to the code as it was before the refactor.

### How the review was done

1. Read every file under `src/`, following the booking path end to end: `routes/booking.routes.ts`
   → `controllers/booking/bookingCRUD.ts` → `services/booking.service.ts` →
   `repositories/booking.repositary.ts` → `models/booking.model.ts`, and the room and user
   code it touches.
2. Marked a finding wherever one of these was true:
   - a module had more than one reason to change,
   - a business policy was written as a conditional instead of data,
   - a class built the concrete thing it depends on,
   - an interface forced its consumers to depend on methods they never call,
   - a declared type promised something the code did not deliver.
3. Wrote the finding down with its file and line, then fixed it in the smallest coherent
   slice and covered the extracted rules with unit tests.

### What was found

| # | Principle | Where | What breaks it |
|---|-----------|-------|----------------|
| 1 | SRP | `services/booking.service.ts` (383 lines) | One class prices rooms, computes tax and points, creates Razorpay orders, verifies payment signatures, runs revenue reports and reshapes Mongo documents for the API. Six reasons to change, in one file. |
| 2 | OCP | `services/booking.service.ts:68,73` | The member discount is an `if / else if` chain on the string `userType`. A new tier means editing the pricing method. Two more `switch` blocks map sort options (`:239`, `:260`), and `getBookingDetailsbyId(id, field: "user" \| "resort")` switches on a string argument (`:350`). |
| 3 | DIP | `services/booking.service.ts:14-17`, `room.service.ts:10-13`, `user.service.ts:9` | Every service builds its own concrete repository as a constructor default (`new BookingRepositary()`), so nothing can be substituted in a test. The service also imports the Razorpay SDK singleton (`config/razorpay.ts`), calls `instance.orders.create` (`:190`) and computes the HMAC itself (`:202`). Controllers then did `const bookingService = new BookingService()` at module scope in nine files. |
| 4 | ISP | `repositories/baseRepositary.ts:6-56` | One abstract base exposes `getAll`, `getOne`, `getById`, `getByEmail`, `create`, `count`, `findOneAndupdate`, `deleteById`, `populate`. Every repository inherits all of it, including `getByEmail`, which only the user and manager repositories need. |
| 5 | LSP / type honesty | `repositories/baseRepositary.ts:4,10,51` | `async getAll<T>(...): Promise<T[]>` returns a raw Mongoose `Query`, `model` is typed `any`, and `deleteById<T>` returns a `deleteOne` result cast as `T`. The generics promise types the implementation does not keep. |
| 6 | Leaky abstraction | `repositories/booking.repositary.ts:12-70` | Subclasses query the Mongoose model directly, so the README's claim that "access to the database is from the repository only" was only true for the methods the base happened to implement. |
| 7 | SRP in the transport layer | `controllers/booking/bookingCRUD.ts:57-77` | The controller runs a business rule: a 30-second `setTimeout` that drops an unpaid booking, reverts the member's points and releases the room dates by calling three services itself. |

### What changed

New modules, each with one job:

| Module | Owns |
|--------|------|
| `domain/pricing/user-tier.ts` | The tier list and the benefit attached to each tier, as data. |
| `domain/pricing/pricing-policy.ts` | `PricingPolicy` + `TierPricingPolicy`: turns a base package cost and a tier into a price. Adding a tier is a table entry, not an `if`. |
| `domain/pricing/booking-price-calculator.ts` | The money rules: room subtotal, tax, points, minimum payable. Pure, no database, no HTTP. |
| `payments/payment-gateway.ts` | `PaymentGateway` and `SignatureVerifier`: what the booking flow needs from a provider, and nothing more. |
| `payments/hmac-signature-verifier.ts` | HMAC-SHA256 signature check, constant-time compare, no network. |
| `payments/razorpay-payment-gateway.ts` | The only file that knows the Razorpay SDK. Injected everywhere else. |
| `mappers/booking.mapper.ts` | `BookingSummary` and `toBookingSummary`: the one place that decides what a booking looks like over the API. |
| `services/reporting/booking-report.service.ts` | Revenue reports, lifted out of the booking lifecycle. |
| `services/booking-hold.service.ts` | The unpaid-booking hold rule, with its collaborators and its timer injected. |
| `repositories/interfaces/*.ts` | Narrow contracts: `BookingReader`, `BookingWriter`, `BookingRevenueReader`, `RoomBookingReader`, `BookingUserReader`. |
| `container.ts` | The composition root. Every repository, policy, adapter and service is built here once, and controllers and middleware import the instances. Nothing else in the codebase calls `new XService()`. |

Before and after, for the tier discount:

```ts
// before - services/booking.service.ts
if (userType === "platinum") {
    packageCost = Math.floor(packageDetails.cost - (packageDetails.cost * 5) / 100);
} else if (userType === "diamond") {
    packageCost = Math.floor(packageDetails.cost - (packageDetails.cost * 15) / 100);
} else {
    packageCost = Math.floor(packageDetails.cost);
}

// after - domain/pricing/user-tier.ts + pricing-policy.ts
export const TIER_BENEFITS = {
    member: { discountPercent: 0 },
    platinum: { discountPercent: 5 },
    diamond: { discountPercent: 15 },
};
```

`BookingService` now receives `BookingReader & BookingWriter`, `BookingUserReader`,
`RoomBookingReader`, `BookingPriceCalculator` and `PaymentGateway`; it no longer constructs
anything, imports the payment SDK, or reshapes documents. `BookingRepositary` no longer
extends the fat base repository: it implements the three booking contracts and nothing else.

The controller that used to own the 30-second rule now says one thing:

```ts
bookingHoldService.scheduleRelease({ userId: req.user._id, booking, date });
```

### Result

- `npm run typecheck` (`tsc --noEmit`, `strict: true`): **0 errors**, before and after.
- `npm test` (`jest` + `ts-jest`): **21 tests, all passing**, covering the tier pricing,
  the price/points arithmetic, the Razorpay signature check, the order creation payload and
  the booking hold, with no database and no network.
- Behaviour preserved: the pricing arithmetic, the 22% tax, the points rules, the 1000
  minimum payable, the payment verification, the booking lifecycle and every route are
  unchanged. Two deliberate normalisations: `pointsUsed` is now always a number (it could be
  `undefined` in the old `amount` object) and `IBooking.roomDetail` now describes the shape
  the schema actually stores (`roomTypeId`, `packageName`) instead of a different one.
- `dist/` was not rebuilt: it is a committed build artefact and regenerating it would bury
  the review in compiled output. Run `npm run build` before deploying this branch.

### Found but not fixed (out of scope for a SOLID review)

- `BookingService.getBookingCounts` typed its query `getAll<IResort>` while counting bookings
  (the count was right, the type was a lie). The rewrite types it as bookings.
- `BookingReportService.monthlyRevenue` fills months with no bookings using a hardcoded
  `2023-` prefix, so the empty months of any other year are labelled 2023.
- `searchSortedBookingDetails` accepts `searchInput` and never uses it.
- `UserService.updateCancelBooking` hardcodes the cancellation fee (`-taxCost / 3`, minus
  2000) as arithmetic inside a user method.
- `config/razorpay.ts` and `utils/twilio.ts` build their SDK clients at import time, so the
  environment has to be loaded before the app is imported.
- `BaseRepository.getByEmail` still sits in the generic base for the rest of the application,
  and the other repositories still extend it.

### Running it

```bash
npm install
npm run typecheck   # tsc --noEmit
npm test            # jest
npm run build       # tsc -> dist/
```

---

## Features

- Twilio OTP verification.
- Room Packages with unique benefits for user preferences.
- Points System that rewards users for bookings and can be redeemed in future reservations.
- Membership loyalty scheme which offers exclusive benefits for the users.
- Wishlist for saving preferred dates for future bookings effortlessly.
- Razorpay payment gateway for a safe and seamless payment experience.
- Manager-side Management for managing gallery, users, rooms, FAQs
- Admin-side Management for managing managers, Resorts, etc.

## Technologies Used

- TypeScript
- NodeJS with Express.js
- MongoDB with Mongoose
- JWT authorization
- RESTful API
- Deployed on AWS utilizing an EC2 instance managed by NGINX.

- **Repository Design Pattern**:

  - Extensive use of **OOPS programming paradigm**.
  - Access to the database is from the repository only.
  - Generic CRUD Repository
  - Easy to replace the database.
  - Easy to replace third-party modules.
- **Backend Validation**:

  - Request Body: Yup module and custom RegEx.
  - Request Params: Validator module.
- **Error handling**

  - Error handled globally.
  - Errors handled through the OOPS programming paradigm.
  - Separation of operational and unexpected errors.

## Users

There are 3 types of users in the application:

- Admin
- Managers
- Guests
