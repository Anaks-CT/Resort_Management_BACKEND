import { BookingPriceCalculator } from "./domain/pricing/booking-price-calculator";
import { TierPricingPolicy } from "./domain/pricing/pricing-policy";
import { RazorpayPaymentGateway } from "./payments/razorpay-payment-gateway";
import BookingRepositary from "./repositories/booking.repositary";
import CompanyRepositary from "./repositories/company.repositary";
import GallaryRepositary from "./repositories/gallary.repositary";
import ManagerRepositary from "./repositories/manager.repositary";
import ResortRepositary from "./repositories/resort.repositary";
import RestaurantRepositary from "./repositories/restaurant.repositary";
import RoomRespositary from "./repositories/room.repositary";
import UserRepository from "./repositories/user.repository";
import WishlistRepositary from "./repositories/wishlist.repositary";
import { AuthService } from "./services/auth.service";
import BookingHoldService from "./services/booking-hold.service";
import BookingService from "./services/booking.service";
import CompanyService from "./services/company.service";
import GallaryService from "./services/gallary.service";
import ManagerService from "./services/manager.service";
import BookingReportService from "./services/reporting/booking-report.service";
import RestaurantService from "./services/restaurant.service";
import ResortService from "./services/resort.service";
import RoomService from "./services/room.service";
import UserService from "./services/user.service";
import WishlistService from "./services/wishllist.service";

/**
 * The composition root.
 *
 * Every object in the application is built here, once, and handed out fully
 * wired. Before, each controller and middleware built its own services with
 * `new XService()`, which meant every file silently depended on the concrete
 * class, the repositories inside it, and the order they were created in.
 *
 * Nothing outside this file constructs a service or a repository.
 */

// Repositories (the only layer that talks to Mongo)
const bookingRepository = new BookingRepositary();
const roomRepository = new RoomRespositary();
const userRepository = new UserRepository();
const resortRepository = new ResortRepositary();
const companyRepository = new CompanyRepositary();
const managerRepository = new ManagerRepositary();
const gallaryRepository = new GallaryRepositary();
const restaurantRepository = new RestaurantRepositary();
const wishlistRepository = new WishlistRepositary();

// Domain policies and adapters
const priceCalculator = new BookingPriceCalculator(new TierPricingPolicy());
const paymentGateway = new RazorpayPaymentGateway();

// Services
export const userService = new UserService(userRepository);
export const roomService = new RoomService(roomRepository, resortRepository);
export const resortService = new ResortService(
    resortRepository,
    gallaryRepository,
    companyRepository
);
export const companyService = new CompanyService(companyRepository);
export const managerService = new ManagerService(managerRepository, resortRepository);
export const gallaryService = new GallaryService(gallaryRepository);
export const restaurantService = new RestaurantService(restaurantRepository);
export const wishlistService = new WishlistService(wishlistRepository, userRepository);
export const authService = new AuthService(userRepository, managerRepository);

export const bookingService = new BookingService(
    bookingRepository,
    userRepository,
    roomRepository,
    priceCalculator,
    paymentGateway
);
export const bookingReportService = new BookingReportService(bookingRepository);
export const bookingHoldService = new BookingHoldService(
    bookingService,
    roomService,
    userService
);
