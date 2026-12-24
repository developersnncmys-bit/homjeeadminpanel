/* ===== FILE: EditEnquiryModal.jsx (FULL UPDATED) ===== */
// import React, { useEffect, useState, useRef } from "react";
// import { Modal, Button, Form, Row, Col, InputGroup } from "react-bootstrap";
// import AddressPickerModal from "./AddressPickerModal";
// import TimePickerModal from "./TimePickerModal";
// import { BASE_URL } from "../utils/config";
// import { ImCancelCircle } from "react-icons/im";
// import { FaCheck } from "react-icons/fa6";
// import { FaEdit } from "react-icons/fa";

// const normalizePhone = (s = "") => s.replace(/[^\d]/g, "").replace(/^91/, "");

// const ALLOWED_SERVICE_EDIT_STATUSES = [
//   "pending",
//   // "confirmed",
//   "rescheduled",
//   "customer unreachable",
// ];
// const norm = (v = "") => String(v).toLowerCase().trim();

// const EditEnquiryModal = ({
//   show,
//   onClose,
//   enquiry,
//   onUpdated,
//   title,
//   leadMode = false,
// }) => {
//   const [saving, setSaving] = useState(false);

//   const [customerName, setCustomerName] = useState("");
//   const [customerPhone, setCustomerPhone] = useState("");

//   const [formName, setFormName] = useState("");

//   const [houseFlatNumber, setHouseFlatNumber] = useState("");
//   const [streetArea, setStreetArea] = useState("");
//   const [landMark, setLandMark] = useState("");
//   const [city, setCity] = useState("");
//   const [location, setLocation] = useState(null);

//   const [slotDate, setSlotDate] = useState("");
//   const [slotTime, setSlotTime] = useState("");

//   const [services, setServices] = useState([]);
//   const [initialServiceCount, setInitialServiceCount] = useState(0);

//   const [status, setStatus] = useState("Pending");
//   const [paymentMethod, setPaymentMethod] = useState("Cash");
//   const [paymentStatus, setPaymentStatus] = useState("Unpaid");

//   const [paidAmount, setPaidAmount] = useState("");

//   const [deepList, setDeepList] = useState([]);

//   const [editingFinal, setEditingFinal] = useState(false);
//   const [draftFinalTotal, setDraftFinalTotal] = useState("");

//   const [serverFinalTotal, setServerFinalTotal] = useState(0);
//   const [originalFinalTotal, setOriginalFinalTotal] = useState(0);
//   const [currentBackendFinal, setCurrentBackendFinal] = useState(0); // backend finalTotal snapshot

//   const [serverBookingAmount, setServerBookingAmount] = useState(0);

//   // AYTP + refund for lead mode only
//   const [amountYetToPay, setAmountYetToPay] = useState(0);
//   const [refundAmount, setRefundAmount] = useState(0);

//   // NEW: show which installment is due + helper note (payment request not sent)
//   const [aytpStageLabel, setAytpStageLabel] = useState("");
//   const [aytpNote, setAytpNote] = useState("");

//   // House painting fields
//   const [siteVisitCharges, setSiteVisitCharges] = useState(0);
//   const [firstPaid, setFirstPaid] = useState(false);
//   const [secondPaid, setSecondPaid] = useState(false);
//   const [finalPaid, setFinalPaid] = useState(false);

//   const [firstAmount, setFirstAmount] = useState(0);
//   const [secondAmount, setSecondAmount] = useState(0);
//   const [finalAmount, setFinalAmount] = useState(0);

//   const [editingSiteVisit, setEditingSiteVisit] = useState(false);
//   const [draftSiteVisit, setDraftSiteVisit] = useState("");

//   const [showCityUnavailableModal, setShowCityUnavailableModal] =
//     useState(false);
//   const [cityUnavailableMsg, setCityUnavailableMsg] = useState("");

//   // NEW: snapshot installment objects from backend (used for AYTP rules)
//   const [hpPay, setHpPay] = useState({
//     first: {},
//     second: {},
//     final: {},
//   });
//   const [dcPay, setDcPay] = useState({
//     first: {},
//     final: {},
//   });

//   const bookingStatus =
//     enquiry?.raw?.bookingDetails?.status || enquiry?.raw?.status || "Pending";

//   const isPendingBooking = bookingStatus.toLowerCase() === "pending";

//   const canEditServices = ALLOWED_SERVICE_EDIT_STATUSES.includes(
//     bookingStatus.toLowerCase(),
//   );

//   // ---------------------------------------
//   // Disable Save if any required field is missing
//   // ---------------------------------------
//   const isFormValid = (() => {
//     if (!enquiry?.bookingId) return false;

//     // customer
//     if (!customerName.trim()) return false;
//     const ph = (customerPhone || "").trim();
//     if (!ph || ph.length !== 10) return false;

//     // address
//     if (!houseFlatNumber.trim()) return false;
//     if (!streetArea.trim()) return false;
//     if (!city.trim()) return false;
//     if (!location?.coordinates || location.coordinates.length !== 2)
//       return false;

//     // slot
//     if (!slotDate.trim()) return false;
//     if (!slotTime.trim()) return false;

//     // services
//     if (!services || services.length === 0) return false;

//     for (let i = 0; i < services.length; i++) {
//       const s = services[i] || {};
//       const cat = (s.category || "").toLowerCase().trim();

//       if (!String(s.category || "").trim()) return false;

//       // for non-house-painting, require subCategory + serviceName
//       if (cat !== "house painting") {
//         if (!String(s.subCategory || "").trim()) return false;
//         if (!String(s.serviceName || "").trim()) return false;
//       }

//       // deep cleaning needs valid positive price
//       if (cat === "deep cleaning") {
//         const price = Number(s.price || 0);
//         if (!Number.isFinite(price) || price <= 0) return false;
//       }
//     }

//     return true;
//   })();
//   const invalidateSlot = (reason = "user") => {
//     if (!isPendingBooking) return;

//     // ✅ Do NOT clear slot during initial modal load / auto sync
//     if (reason === "auto" && initialSlotLoadedRef.current) return;

//     setSlotDate("");
//     setSlotTime("");
//   };
//   const isHousePaintingService = services.some(
//     (s) => s.category?.toLowerCase() === "house painting",
//   );

//   const hasDeepCleaningService = services.some(
//     (s) => (s.category || "").toLowerCase() === "deep cleaning",
//   );

//   const hasUnselectedDeepCleaningService = services.some(
//     (s) => s.category?.toLowerCase() === "deep cleaning" && !s.serviceName,
//   );

//   const hasExistingDeepCleaningServiceFromBackend =
//     initialServiceCount > 0 &&
//     services.some(
//       (s) =>
//         s.category?.toLowerCase() === "deep cleaning" && s.serviceName?.trim(),
//     );

//   const hasServiceBeenModified = services.length !== initialServiceCount;

//   // Refs to track service changes
//   const serviceUpdatesRef = useRef(new Set());
//   const initialLoadRef = useRef(true);
//   const initialSlotLoadedRef = useRef(false);
//   const deepCleaningPackageIds = services
//     .filter((s) => s.category?.toLowerCase() === "deep cleaning")
//     .map((s) => {
//       const pkg = deepList.find(
//         (d) => d.name === s.serviceName || d.serviceName === s.serviceName,
//       );
//       return pkg?._id;
//     })
//     .filter(Boolean);

//   /* ===========================
//      HOISTED HELPERS (USED EARLY)
//   ============================ */
//   function n(v) {
//     const x = Number(v);
//     return Number.isFinite(x) ? x : 0;
//   }

//   function normStatus(s) {
//     return String(s || "")
//       .toLowerCase()
//       .trim();
//   }

//   /**
//    * Initial modal load calculation:
//    * Use backend payment fields:
//    * - Pending => requestedAmount
//    * - Partial => remaining
//    * - Paid => move to next installment
//    * If requestedAmount is 0 (request not sent) => show note + (finalTotal - paidAmount)
//    */
//   function computeAYTPFromBackendInstallments({
//     isHousePainting,
//     finalTotal,
//     paidAmount,
//     hpPay,
//     dcPay,
//   }) {
//     const FT = n(finalTotal);
//     const PAID = n(paidAmount);

//     if (!(FT > 0)) return { amount: 0, label: "", note: "" };

//     const firstP = isHousePainting ? hpPay?.first : dcPay?.first;
//     const secondP = isHousePainting ? hpPay?.second : null;
//     const finalP = isHousePainting ? hpPay?.final : dcPay?.final;

//     const fStatus = normStatus(firstP?.status);
//     const sStatus = normStatus(secondP?.status);
//     const fnStatus = normStatus(finalP?.status);

//     const fReq = n(firstP?.requestedAmount);
//     const sReq = n(secondP?.requestedAmount);
//     const fnReq = n(finalP?.requestedAmount);

//     const fRem = n(firstP?.remaining);
//     const sRem = n(secondP?.remaining);
//     const fnRem = n(finalP?.remaining);

//     const wait = (label) => ({
//       amount: 0,
//       label,
//       note: `Wait for payment request for ${label.toLowerCase()}.`,
//     });

//     const showPendingOrPartial = ({ status, req, rem, label }) => {
//       // pending + requestedAmount>0 => show requestedAmount
//       if (status === "pending" && req > 0) {
//         return { amount: req, label, note: "" };
//       }
//       // partial + remaining>0 => show remaining
//       if (status === "partial" && rem > 0) {
//         return { amount: rem, label, note: "" };
//       }
//       // otherwise => wait
//       return wait(label);
//     };

//     // ---------------- HOUSE PAINTING (first -> second -> final) ----------------
//     if (isHousePainting) {
//       // 1) first not paid
//       if (fStatus !== "paid") {
//         return showPendingOrPartial({
//           status: fStatus,
//           req: fReq,
//           rem: fRem,
//           label: "First payment",
//         });
//       }

//       // 2) first paid, second not paid
//       if (sStatus !== "paid") {
//         return showPendingOrPartial({
//           status: sStatus,
//           req: sReq,
//           rem: sRem,
//           label: "Second payment",
//         });
//       }

//       // 3) first+second paid, final not paid
//       if (fnStatus !== "paid") {
//         return showPendingOrPartial({
//           status: fnStatus,
//           req: fnReq,
//           rem: fnRem,
//           label: "Final payment",
//         });
//       }

//       return { amount: 0, label: "All payments completed", note: "" };
//     }

//     // ---------------- DEEP CLEANING (first -> final) ----------------
//     // 1) first not paid
//     if (fStatus !== "paid") {
//       return showPendingOrPartial({
//         status: fStatus,
//         req: fReq,
//         rem: fRem,
//         label: "First payment",
//       });
//     }

//     // 2) first paid, final not paid
//     if (fnStatus !== "paid") {
//       return showPendingOrPartial({
//         status: fnStatus,
//         req: fnReq,
//         rem: fnRem,
//         label: "Final payment",
//       });
//     }

//     return { amount: 0, label: "All payments completed", note: "" };
//   }

//   const recomputeTotalsFromServices = (svcList) => {
//     const sum = (svcList || []).reduce(
//       (acc, s) => acc + Number(s?.price || 0),
//       0,
//     );

//     setServerFinalTotal(sum);

//     if (!leadMode) {
//       setServerBookingAmount(Math.round(sum * 0.2));
//     }

//     setDraftFinalTotal(String(sum));
//   };
//   /**
//    * When finalTotal is edited (frontend) and differs from backend finalTotal:
//    * - House painting:
//    *   - First not paid => 40% of edited FT
//    *   - First paid & second pending => (80% FT - firstRequestedAmount(back-end))
//    *   - First+second paid & final pending => (FT - (firstReq + secondReq))
//    *   - Any "partial" installment => show (FT - paidAmount)
//    *   - If requestedAmount is 0 (request not sent) => show note + (FT - paidAmount)
//    *
//    * - Deep cleaning:
//    *   - First not paid => 20% of edited FT
//    *   - First paid & final pending => (FT - firstRequestedAmount(back-end))
//    *   - Final partial => (FT - paidAmount)
//    *   - If requestedAmount is 0 => show note + (FT - paidAmount)
//    */
//   function computeAYTPAfterFinalTotalEdit({
//     isHousePainting,
//     updatedFinalTotal,
//     paidAmount, // not used for partial math anymore (as per your new rules)
//     hpPay,
//     dcPay,
//   }) {
//     const FT = n(updatedFinalTotal);
//     if (!(FT > 0)) return { amount: 0, label: "", note: "" };

//     const firstP = isHousePainting ? hpPay?.first : dcPay?.first;
//     const secondP = isHousePainting ? hpPay?.second : null;
//     const finalP = isHousePainting ? hpPay?.final : dcPay?.final;

//     const fStatus = normStatus(firstP?.status);
//     const sStatus = normStatus(secondP?.status);
//     const fnStatus = normStatus(finalP?.status);

//     const firstReq = n(firstP?.requestedAmount);
//     const secondReq = n(secondP?.requestedAmount);

//     const firstPaidAmt = n(firstP?.amount);
//     const secondPaidAmt = n(secondP?.amount);
//     const finalPaidAmt = n(finalP?.amount);

//     const wait = (label) => ({
//       amount: 0,
//       label,
//       note: `Wait for payment request for ${label.toLowerCase()}.`,
//     });

//     const clamp0 = (v) => Math.max(0, n(v));

//     // ---------------- HOUSE PAINTING ----------------
//     if (isHousePainting) {
//       // Stage = first (if first not paid)
//       if (fStatus !== "paid") {
//         const base = Math.round(FT * 0.4);

//         if (fStatus === "pending") {
//           return { amount: clamp0(base), label: "First payment", note: "" };
//         }
//         if (fStatus === "partial") {
//           return {
//             amount: clamp0(base - firstPaidAmt),
//             label: "First payment",
//             note: "",
//           };
//         }
//         return wait("First payment");
//       }

//       // Stage = second (first paid, second not paid)
//       if (sStatus !== "paid") {
//         const base80 = Math.round(FT * 0.8);

//         if (sStatus === "pending") {
//           return {
//             amount: clamp0(base80 - firstReq),
//             label: "Second payment",
//             note: "",
//           };
//         }
//         if (sStatus === "partial") {
//           return {
//             amount: clamp0(base80 - (firstReq + secondPaidAmt)),
//             label: "Second payment",
//             note: "",
//           };
//         }
//         return wait("Second payment");
//       }

//       // Stage = final (first+second paid, final not paid)
//       if (fnStatus !== "paid") {
//         if (fnStatus === "pending") {
//           return {
//             amount: clamp0(FT - (firstReq + secondReq)),
//             label: "Final payment",
//             note: "",
//           };
//         }
//         if (fnStatus === "partial") {
//           return {
//             amount: clamp0(FT - (firstReq + secondReq + finalPaidAmt)),
//             label: "Final payment",
//             note: "",
//           };
//         }
//         return wait("Final payment");
//       }

//       return { amount: 0, label: "All payments completed", note: "" };
//     }

//     // ---------------- DEEP CLEANING ----------------
//     // Stage = first (if first not paid)
//     if (fStatus !== "paid") {
//       const base = Math.round(FT * 0.2);

//       if (fStatus === "pending") {
//         return { amount: clamp0(base), label: "First payment", note: "" };
//       }
//       if (fStatus === "partial") {
//         return {
//           amount: clamp0(base - firstPaidAmt),
//           label: "First payment",
//           note: "",
//         };
//       }
//       return wait("First payment");
//     }

//     // Stage = final (first paid, final not paid)
//     if (fnStatus !== "paid") {
//       if (fnStatus === "pending") {
//         return {
//           amount: clamp0(FT - firstReq),
//           label: "Final payment",
//           note: "",
//         };
//       }
//       if (fnStatus === "partial") {
//         return {
//           amount: clamp0(FT - (firstReq + finalPaidAmt)),
//           label: "Final payment",
//           note: "",
//         };
//       }
//       return wait("Final payment");
//     }

//     return { amount: 0, label: "All payments completed", note: "" };
//   }

//   const applyManualSiteVisit = () => {
//     const v = Number(draftSiteVisit || 0);

//     if (!Number.isFinite(v) || v < 0) {
//       alert("Site visit charges must be a valid number");
//       return;
//     }

//     setSiteVisitCharges(v);

//     // ✅ keep UI services row in sync (if house painting service exists)
//     setServices((prev) =>
//       prev.map((s) =>
//         (s.category || "").toLowerCase() === "house painting"
//           ? { ...s, price: String(v) }
//           : s,
//       ),
//     );

//     setEditingSiteVisit(false);
//   };

//   // -------------------------------------------
//   // LOAD ENQUIRY — uses backend installment rules first
//   // -------------------------------------------
//   useEffect(() => {
//     if (!enquiry?.raw) return;

//     try {
//       const {
//         customer,
//         address,
//         selectedSlot,
//         service,
//         bookingDetails,
//         formName: fm,
//       } = enquiry.raw;

//       setCustomerName(customer?.name || "");
//       setCustomerPhone(
//         normalizePhone(enquiry?.contact) || customer?.phone || "",
//       );
//       setFormName(fm || enquiry?.formName || "");

//       setHouseFlatNumber(address?.houseFlatNumber || "");
//       setStreetArea(address?.streetArea || "");
//       setLandMark(address?.landMark || "");
//       setCity(address?.city || "");
//       setLocation(address?.location || null);

//       setSlotDate(selectedSlot?.slotDate || "");
//       setSlotTime(selectedSlot?.slotTime || "");

//       // ✅ mark initial slot as loaded
//       initialSlotLoadedRef.current = true;
//       // Load services
//       const loadedServices = (service || []).map((s) => {
//         const raw = s || {};
//         const priceVal = raw.price ?? raw.totalAmount ?? raw.amount ?? "";
//         return {
//           category: raw.category || "Deep Cleaning",
//           subCategory: raw.subCategory || "",
//           serviceName: raw.serviceName || raw.name || "",
//           price: priceVal !== undefined ? String(priceVal) : "",
//           bookingAmount: raw.bookingAmount || "",
//           packageId: raw.packageId || null,
//         };
//       });

//       setServices(loadedServices);
//       setInitialServiceCount(service?.length || 0);

//       // Backend totals
//       const backendOriginal = Number(bookingDetails?.originalTotalAmount || 0);
//       const backendFinal = Number(
//         bookingDetails?.finalTotal ?? bookingDetails?.originalTotalAmount ?? 0,
//       );
//       const backendPaid = Number(bookingDetails?.paidAmount || 0);
//       const backendBooking = Number(bookingDetails?.bookingAmount || 0);

//       setOriginalFinalTotal(backendOriginal);
//       setServerFinalTotal(backendFinal);
//       setCurrentBackendFinal(backendFinal);
//       setDraftFinalTotal(String(backendFinal));
//       setPaidAmount(String(backendPaid));
//       setServerBookingAmount(backendBooking);

//       // House painting info
//       const isHP = (service || []).some(
//         (it) => it.category?.toLowerCase() === "house painting",
//       );
//       const svc = Number(bookingDetails?.siteVisitCharges || 0);
//       setSiteVisitCharges(svc);
//       setDraftSiteVisit(String(svc || 0));

//       const firstP = bookingDetails?.firstPayment || {};
//       const secondP = bookingDetails?.secondPayment || {};
//       const finalP = bookingDetails?.finalPayment || {};

//       // Snapshot payments (for rules)
//       setHpPay({
//         first: {
//           status: firstP?.status,
//           requestedAmount: n(firstP?.requestedAmount),
//           remaining: n(firstP?.remaining),
//           amount: n(firstP?.amount),
//         },
//         second: {
//           status: secondP?.status,
//           requestedAmount: n(secondP?.requestedAmount),
//           remaining: n(secondP?.remaining),
//           amount: n(secondP?.amount),
//         },
//         final: {
//           status: finalP?.status,
//           requestedAmount: n(finalP?.requestedAmount),
//           remaining: n(finalP?.remaining),
//           amount: n(finalP?.amount),
//         },
//       });

//       setDcPay({
//         first: {
//           status: firstP?.status,
//           requestedAmount: n(firstP?.requestedAmount),
//           remaining: n(firstP?.remaining),
//           amount: n(firstP?.amount),
//         },
//         final: {
//           status: finalP?.status,
//           requestedAmount: n(finalP?.requestedAmount),
//           remaining: n(finalP?.remaining),
//           amount: n(finalP?.amount),
//         },
//       });

//       if (isHP) {
//         const fPaid = bookingDetails?.firstPayment?.status === "paid";
//         const sPaid = bookingDetails?.secondPayment?.status === "paid";
//         const fnPaid = bookingDetails?.finalPayment?.status === "paid";

//         setFirstPaid(!!fPaid);
//         setSecondPaid(!!sPaid);
//         setFinalPaid(!!fnPaid);

//         setFirstAmount(Number(bookingDetails?.firstPayment?.amount || 0));
//         setSecondAmount(Number(bookingDetails?.secondPayment?.amount || 0));
//         setFinalAmount(Number(bookingDetails?.finalPayment?.amount || 0));
//       }

//       // Lead mode AYTP on initial load: strictly from backend installment fields
//       if (leadMode) {
//         const calc = computeAYTPFromBackendInstallments({
//           isHousePainting: isHP,
//           finalTotal: backendFinal,
//           paidAmount: backendPaid,
//           hpPay: {
//             first: firstP,
//             second: secondP,
//             final: finalP,
//           },
//           dcPay: {
//             first: firstP,
//             final: finalP,
//           },
//         });

//         setRefundAmount(0);
//         setAmountYetToPay(calc.amount);
//         setAytpStageLabel(calc.label);
//         setAytpNote(calc.note);
//       }
//     } catch (err) {
//       console.error("Load enquiry error:", err);
//     }

//     if (initialLoadRef.current) {
//       initialLoadRef.current = false;
//     }
//   }, [enquiry, leadMode]);

//   // ---------------------------------------
//   // Deep cleaning list fetch
//   // ---------------------------------------
//   // ✅ fetch deep cleaning packages by city whenever city changes
//   useEffect(() => {
//     if (!show) return;

//     const cityName = (city || "").trim();
//     if (!cityName) {
//       setDeepList([]);
//       return;
//     }

//     const controller = new AbortController();

//     (async () => {
//       try {
//         const res = await fetch(
//           `${BASE_URL}/deeppackage/deep-cleaning-packages/by-city-name/${encodeURIComponent(cityName)}`,
//           { signal: controller.signal },
//         );

//         const data = await res.json();
//         const list = Array.isArray(data?.data) ? data.data : [];
//         setDeepList(list);

//         if (list.length === 0) {
//           setCityUnavailableMsg(
//             `We are not available for ${cityName}. Please choose another location.`,
//           );
//           setShowCityUnavailableModal(true);
//         }
//       } catch (e) {
//         if (e?.name === "AbortError") return;
//         console.error("city wise deep packages fetch failed:", e);
//         setDeepList([]);
//         setCityUnavailableMsg(
//           "Unable to fetch packages for this city. Please try again.",
//         );
//         setShowCityUnavailableModal(true);
//       }
//     })();

//     return () => controller.abort();
//   }, [show, city]);

//   useEffect(() => {
//     if (!show) return;

//     setServices((prev) => {
//       // no city packages => make deep cleaning invalid
//       if (!deepList || deepList.length === 0) {
//         const next = prev.map((s) => {
//           if ((s.category || "").toLowerCase() !== "deep cleaning") return s;
//           if (!s.serviceName?.trim()) return s;
//           return {
//             ...s,
//             packageId: null,
//             price: "0",
//             coinDeduction: 0,
//             teamMembersRequired: 0,
//             duration: 0,
//           };
//         });

//         invalidateSlot("auto");
//         recomputeTotalsFromServices(next);
//         return next;
//       }

//       const next = prev.map((s) => {
//         if ((s.category || "").toLowerCase() !== "deep cleaning") return s;
//         if (!s.serviceName?.trim()) return s;

//         // ✅ match by SAME serviceName across cities
//         const pkg =
//           deepList.find(
//             (d) => (d.name || "").trim() === (s.serviceName || "").trim(),
//           ) || deepList.find((d) => String(d._id) === String(s.packageId));

//         // if not found in this city list
//         if (!pkg) {
//           return {
//             ...s,
//             packageId: null,
//             price: "0",
//             coinDeduction: 0,
//             teamMembersRequired: 0,
//             duration: 0,
//           };
//         }

//         return {
//           ...s,
//           // ✅ keep UI fields synced with city-wise package
//           subCategory: pkg.category, // your city response has `category`
//           serviceName: pkg.name,
//           packageId: pkg._id,
//           price: String(pkg.totalAmount || 0),

//           // ✅ THESE WERE MISSING in your earlier sync
//           coinDeduction: Number(pkg.coinsForVendor || 0),
//           teamMembersRequired: Number(pkg.teamMembers || 0),
//           duration: Number(pkg.durationMinutes || 0),
//         };
//       });

//       invalidateSlot("auto");
//       recomputeTotalsFromServices(next);
//       return next;
//     });

//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [deepList, show]);

//   // ---------------------------------------
//   // ADD SERVICE
//   // ---------------------------------------
//   const addService = () => {
//     if (!canEditServices) {
//       alert("Service modification is not allowed for this booking status.");
//       return;
//     }
//     setServices((prev) => [
//       ...prev,
//       {
//         category: "Deep Cleaning",
//         subCategory: "",
//         serviceName: "",
//         price: "",
//         bookingAmount: "",
//       },
//     ]);
//   };

//   // ---------------------------------------
//   // REMOVE SERVICE (no AYTP manual calc here; unified effect handles it)
//   // ---------------------------------------
//   const removeService = (idx) => {
//     if (!canEditServices) {
//       alert("Service modification is not allowed for this booking status.");
//       return;
//     }
//     invalidateSlot();
//     if (services.length === 1) {
//       alert("At least one service must remain in the booking.");
//       return;
//     }

//     const currentServices = [...services];
//     const serviceToRemove = currentServices[idx];
//     const removedPrice = Number(serviceToRemove?.price || 0);

//     const newServices = currentServices.filter((_, i) => i !== idx);
//     const newFinalTotal = Math.max(0, serverFinalTotal - removedPrice);

//     let newBookingAmount = serverBookingAmount;

//     if (!leadMode) {
//       newBookingAmount = Math.round(newFinalTotal * 0.2);
//     }

//     setServices(newServices);
//     setServerFinalTotal(newFinalTotal);

//     if (!leadMode) {
//       setServerBookingAmount(newBookingAmount);
//     }
//   };

//   // ---------------------------------------
//   // ON SERVICE CHANGE (no AYTP manual calc here; unified effect handles it)
//   // ---------------------------------------
//   const onServiceChange = (idx, field, value) => {
//     if (!canEditServices) return;

//     setServices((prev) => {
//       const copy = [...prev];
//       const oldPrice = Number(copy[idx]?.price || 0);

//       copy[idx] = {
//         ...copy[idx],
//         [field]: field === "price" && value === "" ? "" : value,
//       };

//       if (field === "subCategory") {
//         invalidateSlot("user");
//       }

//       if (field === "price") {
//         const newPrice = Number(value || 0);
//         const priceDifference = newPrice - oldPrice;

//         if (priceDifference !== 0 && !initialLoadRef.current) {
//           setServerFinalTotal((prevTotal) => {
//             const newTotal = Number(prevTotal || 0) + priceDifference;

//             if (!leadMode) {
//               const bookingAmt = Math.round(newTotal * 0.2);
//               setServerBookingAmount(bookingAmt);
//             }

//             return newTotal;
//           });
//         }
//       }

//       return copy;
//     });
//   };

//   // ---------------------------------------
//   // HANDLE SERVICE SELECTION FROM DROPDOWN (no AYTP manual calc here; unified effect handles it)
//   // ---------------------------------------
//   const handleServiceSelection = (idx, selectedServiceName) => {
//     if (!canEditServices) {
//       alert("Package cannot be changed for this booking status.");
//       return;
//     }

//     invalidateSlot("user");

//     const selectedService = deepList.find(
//       (item) =>
//         item.name === selectedServiceName ||
//         item.serviceName === selectedServiceName,
//     );

//     if (selectedService) {
//       const newPrice = Number(
//         selectedService.totalAmount || selectedService.price || 0,
//       );

//       const currentPrice = Number(services[idx]?.price || 0);
//       const priceDifference = newPrice - currentPrice;

//       setServices((prev) => {
//         const copy = [...prev];
//         copy[idx] = {
//           ...copy[idx],
//           serviceName: selectedServiceName,
//           price: String(newPrice),
//           packageId: selectedService._id,
//         };
//         return copy;
//       });

//       if (priceDifference !== 0 && !initialLoadRef.current) {
//         setServerFinalTotal((prevTotal) => {
//           const newTotal = Number(prevTotal || 0) + priceDifference;

//           if (!leadMode) {
//             const bookingAmt = Math.round(newTotal * 0.2);
//             setServerBookingAmount(bookingAmt);
//           }

//           return newTotal;
//         });
//       }
//     }
//   };

//   // ---------------------------------------
//   // Lead mode AYTP recalculation (installment-aware)
//   // ---------------------------------------
//   useEffect(() => {
//     if (!leadMode || initialLoadRef.current) return;
//     if (!enquiry?.raw) return;

//     const isHP = services.some(
//       (s) => (s.category || "").toLowerCase() === "house painting",
//     );

//     const finalTotalVal = Number(serverFinalTotal || 0);

//     if (!(finalTotalVal > 0)) {
//       setAmountYetToPay(0);
//       setRefundAmount(0);
//       setAytpStageLabel("");
//       setAytpNote("");
//       return;
//     }

//     const paidVal = n(paidAmount);
//     const backendFinalVal = n(currentBackendFinal);

//     let result = { amount: 0, label: "", note: "" };

//     if (finalTotalVal === backendFinalVal) {
//       result = computeAYTPFromBackendInstallments({
//         isHousePainting: isHP,
//         finalTotal: finalTotalVal,
//         paidAmount: paidVal,
//         hpPay,
//         dcPay,
//       });
//     } else {
//       result = computeAYTPAfterFinalTotalEdit({
//         isHousePainting: isHP,
//         updatedFinalTotal: finalTotalVal,
//         paidAmount: paidVal,
//         hpPay,
//         dcPay,
//       });
//     }

//     setRefundAmount(0);
//     setAmountYetToPay(Number(result.amount || 0));
//     setAytpStageLabel(result.label || "");
//     setAytpNote(result.note || "");
//   }, [
//     leadMode,
//     services,
//     serverFinalTotal,
//     paidAmount,
//     currentBackendFinal,
//     hpPay,
//     dcPay,
//     enquiry,
//   ]);

//   // ---------------------------------------
//   // Manual Final Total edit apply
//   // ---------------------------------------
//   const applyManualFinalTotal = () => {
//     const manualValue = Number(draftFinalTotal || 0);

//     if (!Number.isFinite(manualValue) || manualValue < 0) {
//       alert("Final total must be a positive number");
//       return;
//     }

//     setServerFinalTotal(manualValue);

//     if (!leadMode) {
//       const bookingAmt = Math.round(manualValue * 0.2);
//       setServerBookingAmount(bookingAmt);
//     }

//     // LeadMode: ONLY if edited != backend -> apply your formulas,
//     // else show backend installment logic
//     if (leadMode) {
//       const isHP = services.some(
//         (s) => (s.category || "").toLowerCase() === "house painting",
//       );

//       const backendFT = n(currentBackendFinal);
//       const editedFT = manualValue;

//       if (editedFT === backendFT) {
//         const calc = computeAYTPFromBackendInstallments({
//           isHousePainting: isHP,
//           finalTotal: backendFT,
//           paidAmount: Number(paidAmount || 0),
//           hpPay,
//           dcPay,
//         });

//         setAmountYetToPay(calc.amount);
//         setRefundAmount(0);
//         setAytpStageLabel(calc.label);
//         setAytpNote(calc.note);
//       } else {
//         const calc = computeAYTPAfterFinalTotalEdit({
//           isHousePainting: isHP,
//           updatedFinalTotal: editedFT,
//           paidAmount: Number(paidAmount || 0),
//           hpPay,
//           dcPay,
//         });

//         setAmountYetToPay(calc.amount);
//         setRefundAmount(0);
//         setAytpStageLabel(calc.label);
//         setAytpNote(calc.note);
//       }
//     }

//     setEditingFinal(false);
//   };

//   const handleAddressSelect = (addressObj) => {
//     if (!addressObj) return;

//     invalidateSlot("user");

//     setHouseFlatNumber(addressObj.houseFlatNumber || "");

//     setStreetArea(
//       addressObj.streetArea ||
//         addressObj.formattedAddress ||
//         addressObj.addr ||
//         "",
//     );

//     setLandMark(addressObj.landMark || addressObj.landmark || "");

//     setCity(addressObj.city || "");

//     const lat = addressObj.latLng?.lat ?? addressObj.lat;
//     const lng = addressObj.latLng?.lng ?? addressObj.lng;

//     if (lat != null && lng != null) {
//       setLocation({
//         type: "Point",
//         coordinates: [lng, lat],
//       });
//     }
//   };

//   const handleSlotSelect = ({ slotDate: sd, slotTime: st }) => {
//     if (sd) setSlotDate(sd);
//     if (st) setSlotTime(st);
//   };

//   // ---------------------------------------
//   // Local UI flags for address/time modals
//   // ---------------------------------------
//   const [showAddressModal, setShowAddressModal] = useState(false);
//   const [showTimeModal, setShowTimeModal] = useState(false);

//   const canShowFinalTotalEdit =
//     Number(serverFinalTotal) > 0 && Number(serverFinalTotal) != paidAmount; // because your rule is leadMode based

//   const PaymentSummarySection = () => {
//     const totalChange = serverFinalTotal - originalFinalTotal;

//     const isDeepCleaning = services.some(
//       (s) => s.category?.toLowerCase() === "deep cleaning",
//     );

//     // Check if the first payment status is paid and matches the requested amount
//     const isFirstPaymentComplete =
//       enquiry?.raw?.bookingDetails?.firstPayment?.status === "paid" &&
//       enquiry?.raw?.bookingDetails?.firstPayment?.amount ===
//         enquiry?.raw?.bookingDetails?.firstPayment?.requestedAmount;

//     console.log("Enq", enquiry);
//     console.log("isFirstPaymentComplete", enquiry?.raw, isFirstPaymentComplete);

//     return (
//       <div
//         className="mt-3 p-3"
//         style={{
//           background: "#f8f9fa",
//           borderRadius: 8,
//           border: "1px solid #e3e3e3",
//         }}
//       >
//         <h6 style={{ marginBottom: 10 }}>Payment Summary</h6>

//         {/* HOUSE PAINTING ENQUIRY */}
//         {isHousePaintingService && !leadMode && (
//           <div
//             className="d-flex justify-content-between mb-2"
//             style={{ alignItems: "center" }}
//           >
//             <span>Site Visit Charges:</span>

//             {editingSiteVisit ? (
//               <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//                 <Form.Control
//                   type="number"
//                   size="sm"
//                   value={draftSiteVisit}
//                   onChange={(e) => setDraftSiteVisit(e.target.value)}
//                   style={{ width: 120 }}
//                 />
//                 <FaCheck
//                   style={{ cursor: "pointer", color: "green" }}
//                   onClick={applyManualSiteVisit}
//                 />
//                 <ImCancelCircle
//                   style={{ cursor: "pointer", color: "red" }}
//                   onClick={() => {
//                     setDraftSiteVisit(String(siteVisitCharges || 0));
//                     setEditingSiteVisit(false);
//                   }}
//                 />
//               </div>
//             ) : (
//               <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//                 <strong>₹{siteVisitCharges}</strong>
//                 {canEditServices && (
//                   <FaEdit
//                     style={{ cursor: "pointer", color: "#7F6663" }}
//                     onClick={() => {
//                       setDraftSiteVisit(String(siteVisitCharges || 0));
//                       setEditingSiteVisit(true);
//                     }}
//                   />
//                 )}
//               </div>
//             )}
//           </div>
//         )}

//         {/* DEEP CLEANING ENQUIRY */}
//         {isDeepCleaning && !isHousePaintingService && !leadMode && (
//           <>
//             <div className="d-flex justify-content-between mb-1">
//               <span>Original Total Amount:</span>
//               <strong>₹{originalFinalTotal}</strong>
//             </div>

//             {totalChange !== 0 && (
//               <div className="d-flex justify-content-between mb-2">
//                 <span>Total Change:</span>
//                 <strong style={{ color: totalChange < 0 ? "red" : "green" }}>
//                   {totalChange < 0 ? "-" : "+"}₹{Math.abs(totalChange)}
//                 </strong>
//               </div>
//             )}

//             <div
//               className="d-flex justify-content-between mb-2"
//               style={{ alignItems: "center" }}
//             >
//               <span>{totalChange ? "New Total Amount:" : "Total Amount:"}</span>

//               <div>
//                 {editingFinal ? (
//                   <div
//                     style={{ display: "flex", alignItems: "center", gap: 8 }}
//                   >
//                     <Form.Control
//                       type="number"
//                       size="sm"
//                       value={draftFinalTotal}
//                       onChange={(e) => setDraftFinalTotal(e.target.value)}
//                       style={{ width: 120 }}
//                     />
//                     <FaCheck
//                       style={{ cursor: "pointer", color: "green" }}
//                       onClick={applyManualFinalTotal}
//                     />
//                     <ImCancelCircle
//                       style={{ cursor: "pointer", color: "red" }}
//                       onClick={() => {
//                         setDraftFinalTotal(String(serverFinalTotal));
//                         setEditingFinal(false);
//                       }}
//                     />
//                   </div>
//                 ) : (
//                   <div
//                     style={{ display: "flex", alignItems: "center", gap: 8 }}
//                   >
//                     <strong style={{ color: "#007a0a" }}>
//                       ₹{serverFinalTotal}
//                     </strong>

//                     {canShowFinalTotalEdit && (
//                       <FaEdit
//                         style={{ cursor: "pointer", color: "#7F6663" }}
//                         onClick={() => {
//                           setDraftFinalTotal(String(serverFinalTotal));
//                           setEditingFinal(true);
//                         }}
//                       />
//                     )}
//                   </div>
//                 )}
//               </div>
//             </div>

//             <div className="d-flex justify-content-between mb-2">
//               <span>Booking Amount (20% of Final Total):</span>
//               <strong>₹{serverBookingAmount}</strong>
//             </div>
//           </>
//         )}

//         {/* LEAD MODE */}
//         {leadMode &&
//           (isFirstPaymentComplete ? (
//             <>
//               <div className="d-flex justify-content-between mb-1">
//                 <span>Original Total Amount:</span>
//                 <strong>₹{originalFinalTotal}</strong>
//               </div>

//               {totalChange !== 0 && (
//                 <div className="d-flex justify-content-between mb-2">
//                   <span>Total Change:</span>
//                   <strong style={{ color: totalChange < 0 ? "red" : "green" }}>
//                     {totalChange < 0 ? "-" : "+"}₹{Math.abs(totalChange)}
//                   </strong>
//                 </div>
//               )}

//               <div
//                 className="d-flex justify-content-between mb-2"
//                 style={{ alignItems: "center" }}
//               >
//                 <span>
//                   {totalChange ? "New Total Amount:" : "Total Amount:"}
//                 </span>

//                 {editingFinal ? (
//                   <div
//                     style={{ display: "flex", alignItems: "center", gap: 8 }}
//                   >
//                     <Form.Control
//                       type="number"
//                       size="sm"
//                       value={draftFinalTotal}
//                       onChange={(e) => setDraftFinalTotal(e.target.value)}
//                       style={{ width: 120 }}
//                     />
//                     <FaCheck
//                       style={{ cursor: "pointer", color: "green" }}
//                       onClick={applyManualFinalTotal}
//                     />
//                     <ImCancelCircle
//                       style={{ cursor: "pointer", color: "red" }}
//                       onClick={() => {
//                         setDraftFinalTotal(String(serverFinalTotal));
//                         setEditingFinal(false);
//                       }}
//                     />
//                   </div>
//                 ) : (
//                   <div
//                     style={{ display: "flex", alignItems: "center", gap: 8 }}
//                   >
//                     <strong style={{ color: "#007a0a" }}>
//                       ₹{serverFinalTotal}
//                     </strong>
//                     {canShowFinalTotalEdit && (
//                       <FaEdit
//                         style={{ cursor: "pointer", color: "#7F6663" }}
//                         onClick={() => {
//                           setDraftFinalTotal(String(serverFinalTotal));
//                           setEditingFinal(true);
//                         }}
//                       />
//                     )}
//                   </div>
//                 )}
//               </div>

//               <div className="d-flex justify-content-between mb-2">
//                 <span>Amount Paid:</span>
//                 <strong>₹{paidAmount}</strong>
//               </div>

//               {aytpNote ? (
//                 <div
//                   className="mb-2"
//                   style={{ color: "#b26b00", fontSize: 12 }}
//                 >
//                   {aytpNote}
//                 </div>
//               ) : null}

//               {refundAmount > 0 ? (
//                 <div className="d-flex justify-content-between mt-2">
//                   <span style={{ color: "red" }}>Refund Amount:</span>
//                   <strong style={{ color: "red" }}>₹{refundAmount}</strong>
//                 </div>
//               ) : (
//                 <div className="d-flex justify-content-between mt-2">
//                   <div>
//                     <span>Amount Yet To Pay:</span>
//                     <br />
//                     {aytpNote == "" && <small>{aytpStageLabel}</small>}
//                   </div>
//                   <strong>₹{amountYetToPay}</strong>
//                 </div>
//               )}
//             </>
//           ) : isHousePaintingService && siteVisitCharges > 0 ? (
//             <div className="d-flex justify-content-between mb-1">
//               <span>Site Visit Charge:</span>
//               <strong>₹{siteVisitCharges}</strong>
//             </div>
//           ) : null)}
//       </div>
//     );
//   };

//   // -------------------------------------------------------
//   // HANDLE SAVE
//   // -------------------------------------------------------
//   const handleSave = async () => {
//     if (!enquiry?.bookingId) return;

//     if (!customerName.trim()) return alert("Customer name is required");
//     if (!customerPhone.trim() || customerPhone.length !== 10)
//       return alert("Valid phone number is required");

//     if (!houseFlatNumber.trim()) return alert("House/Flat number is required");
//     if (!streetArea.trim()) return alert("Street/Area is required");
//     if (!city.trim()) return alert("City is required");
//     if (!location?.coordinates)
//       return alert("Location coordinates are required");

//     if (!slotDate.trim()) return alert("Slot date is required");
//     if (!slotTime.trim()) return alert("Slot time is required");

//     if (services.length === 0)
//       return alert("At least one service must be added.");

//     for (let i = 0; i < services.length; i++) {
//       const s = services[i];
//       if (!s.category?.trim())
//         return alert(`Service ${i + 1}: Category is required`);
//       if (s.category.toLowerCase() !== "house painting") {
//         if (!s.subCategory?.trim())
//           return alert(`Service ${i + 1}: Subcategory is required`);
//         if (!s.serviceName?.trim())
//           return alert(`Service ${i + 1}: Service Name is required`);
//       }
//       if (s.category.toLowerCase() === "deep cleaning") {
//         if (!s.price || Number(s.price) <= 0)
//           return alert(
//             `Service ${i + 1}: Valid price required for Deep Cleaning`,
//           );
//       }
//     }

//     setSaving(true);

//     try {
//       const addressPayload = {
//         houseFlatNumber,
//         streetArea,
//         landMark,
//         city,
//         location: {
//           type: "Point",
//           coordinates: location.coordinates,
//         },
//       };

//       const slotPayload = {
//         slotDate,
//         slotTime,
//       };

//       const normalizedServices = services.map((s) => {
//         const deepPkg = deepList.find(
//           (d) =>
//             d._id === s.packageId ||
//             d.name === s.serviceName ||
//             d.serviceName === s.serviceName,
//         );

//         return {
//           category: s.category,
//           subCategory: s.subCategory,
//           serviceName: s.serviceName,

//           price: Number(s.price || 0),
//           quantity: s.quantity ?? 1,
//           coinDeduction: deepPkg?.coinsForVendor ?? 0,

//           teamMembersRequired:
//             s.teamMembersRequired ?? deepPkg?.teamMembers ?? 0,

//           duration: s.duration ?? deepPkg?.durationMinutes ?? 0,

//           bookingAmount: s.bookingAmount ?? deepPkg?.bookingAmount ?? 0,

//           packageId: s.packageId ?? deepPkg?._id ?? null,
//         };
//       });

//       normalizedServices.forEach((s, idx) => {
//         if (
//           (s.category || "").toLowerCase() === "deep cleaning" &&
//           !s.packageId
//         ) {
//           throw new Error(`Service ${idx + 1} is missing package mapping`);
//         }
//       });

//       const adjustmentAmount = Math.abs(serverFinalTotal - currentBackendFinal);
//       const scopeType =
//         serverFinalTotal > currentBackendFinal ? "Added" : "Reduced";
//       const approvedBy = scopeType === "Added" ? "customer" : "admin";
//       const currentTime = new Date().toISOString();

//       let priceChange = null;
//       if (adjustmentAmount > 0) {
//         priceChange = {
//           adjustmentAmount,
//           proposedTotal: serverFinalTotal,
//           reason: "",
//           scopeType,
//           status: "approved",
//           requestedBy: "admin",
//           requestedAt: currentTime,
//           approvedBy: approvedBy,
//           approvedAt: currentTime,
//         };
//       }

//       let bookingDetailsPayload = {
//         finalTotal: serverFinalTotal,
//         bookingAmount: serverBookingAmount,
//         paidAmount: Number(paidAmount),
//         ...(priceChange && { priceChange }),
//       };

//       // ✅ always send for house painting (both enquiry + lead)
//       if (isHousePaintingService) {
//         bookingDetailsPayload.siteVisitCharges = Number(siteVisitCharges || 0);
//       }

//       const finalPayload = {
//         customer: {
//           name: customerName,
//           phone: customerPhone,
//           customerId: enquiry?.raw?.customer?.customerId,
//         },
//         service: normalizedServices,
//         bookingDetails: bookingDetailsPayload,
//         address: addressPayload,
//         selectedSlot: slotPayload,
//         formName,
//       };

//       console.log("final payload", finalPayload);

//       const endpoint = leadMode
//         ? `${BASE_URL}/bookings/update-user-booking/${enquiry.bookingId}`
//         : `${BASE_URL}/bookings/update-user-enquiry/${enquiry.bookingId}`;

//       const res = await fetch(endpoint, {
//         method: "PUT",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify(finalPayload),
//       });

//       const data = await res.json();
//       if (!res.ok) throw new Error(data?.message || "Update failed.");

//       onUpdated();
//       onClose();
//     } catch (err) {
//       alert(err.message || "Error updating enquiry.");
//     } finally {
//       setSaving(false);
//     }
//   };

//   // -------------------------------------------------------
//   // MAIN JSX RENDER
//   // -------------------------------------------------------
//   return (
//     <>
//       <Modal
//         show={show}
//         onHide={onClose}
//         size="lg"
//         centered
//         enforceFocus={false}
//       >
//         <Modal.Header closeButton>
//           <Modal.Title style={{ fontSize: 16 }}>
//             {title || "Edit Enquiry"}
//           </Modal.Title>
//         </Modal.Header>

//         <Modal.Body style={{ fontSize: 13 }}>
//           {/* CUSTOMER */}
//           <h6 className="mb-2">Customer *</h6>
//           <Row className="g-2 mb-3">
//             <Col md={6}>
//               <Form.Label>Name</Form.Label>
//               <Form.Control value={customerName} readOnly size="sm" />
//             </Col>

//             <Col md={6}>
//               <Form.Label>Phone *</Form.Label>
//               <InputGroup size="sm">
//                 <InputGroup.Text>+91</InputGroup.Text>
//                 <Form.Control value={customerPhone} readOnly />
//               </InputGroup>
//             </Col>
//           </Row>

//           {/* ADDRESS SECTION */}
//           {isPendingBooking && (
//             <div className="d-flex justify-content-between mb-2">
//               <h6 className="mb-0">Address *</h6>
//               <Button
//                 variant="outline-secondary"
//                 size="sm"
//                 onClick={() => setShowAddressModal(true)}
//               >
//                 Change Address
//               </Button>
//             </div>
//           )}

//           <Row className="g-2 mb-3">
//             <Col md={4}>
//               <Form.Label>House / Flat No.</Form.Label>
//               <Form.Control value={houseFlatNumber} readOnly size="sm" />
//             </Col>
//             <Col md={4}>
//               <Form.Label>Street / Area</Form.Label>
//               <Form.Control value={streetArea} readOnly size="sm" />
//             </Col>
//             <Col md={4}>
//               <Form.Label>Landmark</Form.Label>
//               <Form.Control value={landMark} readOnly size="sm" />
//             </Col>
//           </Row>

//           <Row className="g-2 mb-3">
//             <Col md={4}>
//               <Form.Label>City</Form.Label>
//               <Form.Control value={city} readOnly size="sm" />
//             </Col>
//           </Row>

//           {/* SLOT */}
//           {isPendingBooking && (
//             <div className="d-flex justify-content-between mb-2">
//               <div className="d-flex flex-column mb-2">
//                 <div className="d-flex justify-content-between align-items-center">
//                   <h6 className="mb-0">Selected Slot</h6>
//                 </div>

//                 <small className="text-muted">
//                   Any modification in address and packages can lead you to
//                   select a new available slot.
//                 </small>
//               </div>
//               <Button
//                 variant="outline-secondary"
//                 size="sm"
//                 onClick={() => {
//                   if (
//                     hasExistingDeepCleaningServiceFromBackend &&
//                     !hasServiceBeenModified
//                   ) {
//                     setShowTimeModal(true);
//                     return;
//                   }

//                   if (hasUnselectedDeepCleaningService) {
//                     alert(
//                       "Please select a deep cleaning service before choosing a slot.",
//                     );
//                     return;
//                   }

//                   if (
//                     hasDeepCleaningService &&
//                     deepCleaningPackageIds.length === 0
//                   ) {
//                     alert("Selected service is not linked to a valid package.");
//                     return;
//                   }

//                   setShowTimeModal(true);
//                 }}
//               >
//                 Change Date & Slot
//               </Button>
//             </div>
//           )}

//           <Row className="g-2 mb-3">
//             <Col md={6}>
//               <Form.Label>Date</Form.Label>
//               <Form.Control value={slotDate} readOnly size="sm" />
//             </Col>
//             <Col md={6}>
//               <Form.Label>Time</Form.Label>
//               <Form.Control value={slotTime} readOnly size="sm" />
//             </Col>
//           </Row>

//           {/* SERVICES */}
//           <div className="d-flex justify-content-between mb-2">
//             <h6 className="mb-0">Services</h6>
//             {!isHousePaintingService && (
//               <Button
//                 variant="outline-secondary"
//                 size="sm"
//                 onClick={addService}
//                 disabled={!canEditServices}
//               >
//                 + Add Service
//               </Button>
//             )}
//           </div>

//           {services.map((s, idx) => {
//             const isDC = s.category?.toLowerCase() === "deep cleaning";
//             const isHP = s.category?.toLowerCase() === "house painting";

//             const filteredNames = deepList
//               .filter((item) => norm(item.category) === norm(s.subCategory))
//               .map((item) => ({
//                 label: item.name,
//                 value: item.name,
//                 price: item.totalAmount,
//                 bookingAmount: item.bookingAmount,
//               }));

//             const categoryOptions = [
//               ...new Map(
//                 deepList.map((i) => [norm(i.category), i.category]), // key normalized, value original
//               ).values(),
//             ];

//             return (
//               <Row key={idx} className="g-2 mb-3 align-items-end">
//                 <Col md={isHP ? 4 : 3}>
//                   <Form.Label className="mb-1">Category *</Form.Label>
//                   <Form.Control value={s.category} disabled size="sm" />
//                 </Col>

//                 {!isHP && (
//                   <Col md={3}>
//                     <Form.Label className="mb-1">Subcategory</Form.Label>
//                     <Form.Select
//                       size="sm"
//                       value={s.subCategory}
//                       disabled={!canEditServices}
//                       onChange={(e) =>
//                         onServiceChange(idx, "subCategory", e.target.value)
//                       }
//                     >
//                       <option value="">Select Category *</option>
//                       {categoryOptions.map((cat) => (
//                         <option key={cat} value={cat}>
//                           {cat}
//                         </option>
//                       ))}
//                     </Form.Select>
//                   </Col>
//                 )}

//                 {!isHP && (
//                   <Col md={3}>
//                     <Form.Label className="mb-1">Service Name *</Form.Label>
//                     <Form.Select
//                       size="sm"
//                       value={s.serviceName}
//                       disabled={!canEditServices}
//                       onChange={(e) => {
//                         handleServiceSelection(idx, e.target.value);
//                       }}
//                     >
//                       <option value="">Select Service *</option>
//                       {filteredNames.map((i) => (
//                         <option key={i.value} value={i.value}>
//                           {i.label}
//                         </option>
//                       ))}
//                     </Form.Select>
//                   </Col>
//                 )}

//                 <Col md={isHP ? 4 : 2}>
//                   <Form.Label className="mb-1">
//                     {isDC ? "Price (₹)" : "Site Visit (₹)"}
//                   </Form.Label>
//                   <Form.Control
//                     size="sm"
//                     type="number"
//                     value={s.price}
//                     onChange={(e) =>
//                       onServiceChange(idx, "price", e.target.value)
//                     }
//                     disabled={true}
//                   />
//                 </Col>

//                 {!isHP && (
//                   <Col md={1} className="text-end">
//                     <Button
//                       variant="outline-danger"
//                       size="sm"
//                       onClick={() => removeService(idx)}
//                       disabled={!canEditServices}
//                     >
//                       ×
//                     </Button>
//                   </Col>
//                 )}
//               </Row>
//             );
//           })}

//           <Row className="mt-3">
//             <Col md={3}>
//               <Form.Label>Form Name *</Form.Label>
//               <Form.Control value={formName} size="sm" disabled />
//             </Col>
//           </Row>
//         </Modal.Body>

//         {/* PAYMENT SUMMARY */}
//         {PaymentSummarySection()}

//         <Modal.Footer>
//           <Button variant="secondary" onClick={onClose} disabled={saving}>
//             Cancel
//           </Button>
//           <Button
//             variant="danger"
//             onClick={handleSave}
//             disabled={saving || !isFormValid}
//           >
//             {saving ? "Saving..." : "Save Changes"}
//           </Button>
//         </Modal.Footer>
//       </Modal>

//       {/* ADDRESS MODAL */}
//       {showAddressModal && (
//         <AddressPickerModal
//           initialAddress={streetArea}
//           initialHouseFlatNumber={houseFlatNumber || ""}
//           initialLandmark={landMark || ""}
//           initialCity={city || ""}
//           initialLatLng={
//             location
//               ? { lat: location.coordinates[1], lng: location.coordinates[0] }
//               : undefined
//           }
//           onClose={() => setShowAddressModal(false)}
//           onSelect={handleAddressSelect}
//           bookingId={enquiry?.bookingId}
//         />
//       )}

//       {/* TIME MODAL */}
//       {showTimeModal && (
//         <TimePickerModal
//           onClose={() => setShowTimeModal(false)}
//           onSelect={handleSlotSelect}
//           serviceType={
//             hasDeepCleaningService ? "deep_cleaning" : "house_painting"
//           }
//           city={city}
//           packageId={hasDeepCleaningService ? deepCleaningPackageIds : []}
//           coordinates={{
//             lat: location?.coordinates?.[1],
//             lng: location?.coordinates?.[0],
//           }}
//         />
//       )}
//       <Modal
//         show={showCityUnavailableModal}
//         onHide={() => setShowCityUnavailableModal(false)}
//         centered
//         backdrop="static"
//         keyboard={false}
//       >
//         <Modal.Body
//           style={{ padding: 0, borderRadius: 14, overflow: "hidden" }}
//         >
//           {/* Header strip */}
//           <div
//             style={{
//               padding: "14px 16px",
//               background: "linear-gradient(90deg, #fff3cd, #ffffff)",
//               borderBottom: "1px solid #f1f1f1",
//               display: "flex",
//               alignItems: "center",
//               justifyContent: "space-between",
//               gap: 12,
//             }}
//           >
//             <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
//               <div
//                 style={{
//                   width: 34,
//                   height: 34,
//                   borderRadius: 10,
//                   background: "#ffe8a1",
//                   display: "flex",
//                   alignItems: "center",
//                   justifyContent: "center",
//                   fontSize: 18,
//                 }}
//               >
//                 ⚠️
//               </div>

//               <div style={{ lineHeight: 1.2 }}>
//                 <div
//                   style={{ fontWeight: 700, fontSize: 15, color: "#5c3b00" }}
//                 >
//                   Service Not Available
//                 </div>
//                 <div style={{ fontSize: 12, color: "#8a5a00" }}>
//                   Please choose another location
//                 </div>
//               </div>
//             </div>

//             <Button
//               variant="light"
//               size="sm"
//               onClick={() => setShowCityUnavailableModal(false)}
//               style={{
//                 borderRadius: 10,
//                 border: "1px solid #eee",
//                 padding: "6px 10px",
//                 fontWeight: 600,
//               }}
//             >
//               ✕
//             </Button>
//           </div>

//           {/* Content */}
//           <div style={{ padding: "14px 16px" }}>
//             <div
//               style={{
//                 fontSize: 13,
//                 color: "#333",
//                 background: "#f8f9fa",
//                 border: "1px solid #eee",
//                 borderRadius: 12,
//                 padding: "12px 12px",
//               }}
//             >
//               {cityUnavailableMsg}
//             </div>

//             <div
//               style={{
//                 marginTop: 12,
//                 display: "flex",
//                 justifyContent: "flex-end",
//                 gap: 10,
//               }}
//             >
//               <Button
//                 variant="outline-secondary"
//                 onClick={() => setShowCityUnavailableModal(false)}
//                 style={{
//                   borderRadius: 10,
//                   padding: "8px 14px",
//                   fontWeight: 600,
//                 }}
//               >
//                 Close
//               </Button>
//             </div>
//           </div>
//         </Modal.Body>
//       </Modal>
//     </>
//   );
// };

// export default EditEnquiryModal;


/* ===== FILE: EditEnquiryModal.jsx (FINAL UPDATED - DISCOUNT SAFE) ===== */
import React, { useEffect, useState, useRef } from "react";
import { Modal, Button, Form, Row, Col, InputGroup } from "react-bootstrap";
import AddressPickerModal from "./AddressPickerModal";
import TimePickerModal from "./TimePickerModal";
import { BASE_URL } from "../utils/config";
import { ImCancelCircle } from "react-icons/im";
import { FaCheck } from "react-icons/fa6";
import { FaEdit } from "react-icons/fa";

const normalizePhone = (s = "") => s.replace(/[^\d]/g, "").replace(/^91/, "");
const norm = (v = "") => String(v).toLowerCase().trim();

// Pending points #2 — find a booked Deep Cleaning line's package in the city
// package list. Bookings store subCategory as "Furnished Apartment" while the
// list says "Furnished apartment", and many older bookings have no packageId,
// so the old exact / name-only match either found nothing (package shown
// blank) or picked the same-named package of another category (e.g.
// Unfurnished "1 BHK Cleaning - Classic"). Order: packageId → category+name
// (case-insensitive) → name only.
const findDeepPkg = (list, s) => {
  if (!Array.isArray(list) || !s) return null;
  if (s.packageId) {
    const byId = list.find((d) => String(d._id) === String(s.packageId));
    if (byId) return byId;
  }
  const name = norm(s.serviceName || s.name);
  if (!name) return null;
  const sub = norm(s.subCategory);
  return (
    (sub &&
      list.find(
        (d) => norm(d.category) === sub && norm(d.name || d.serviceName) === name,
      )) ||
    list.find((d) => norm(d.name || d.serviceName) === name) ||
    null
  );
};

const ALLOWED_SERVICE_EDIT_STATUSES = [
  "pending",
  // "confirmed",
  "rescheduled",
  "customer unreachable",
];

export default function EditEnquiryModal({
  show,
  onClose,
  enquiry,
  onUpdated,
  title,
  leadMode = false,
}) {
  const [saving, setSaving] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [formName, setFormName] = useState("");

  const [houseFlatNumber, setHouseFlatNumber] = useState("");
  const [streetArea, setStreetArea] = useState("");
  const [landMark, setLandMark] = useState("");
  const [city, setCity] = useState("");
  const [location, setLocation] = useState(null);

  const [slotDate, setSlotDate] = useState("");
  const [slotTime, setSlotTime] = useState("");

  const [services, setServices] = useState([]);
  const [initialServiceCount, setInitialServiceCount] = useState(0);

  const [paidAmount, setPaidAmount] = useState("");

  const [deepList, setDeepList] = useState([]);

  const [editingFinal, setEditingFinal] = useState(false);
  const [draftFinalTotal, setDraftFinalTotal] = useState("");

  const [serverFinalTotal, setServerFinalTotal] = useState(0);

  // ✅ IMPORTANT: baseline for "Original Total Amount"
  // This MUST be backend FINAL TOTAL (discounted if discount was applied at create)
  const [originalFinalTotal, setOriginalFinalTotal] = useState(0);

  // backend finalTotal snapshot
  const [currentBackendFinal, setCurrentBackendFinal] = useState(0);

  const [serverBookingAmount, setServerBookingAmount] = useState(0);

  // AYTP + refund for lead mode only
  const [amountYetToPay, setAmountYetToPay] = useState(0);
  const [refundAmount, setRefundAmount] = useState(0);

  // NEW: show which installment is due + helper note (payment request not sent)
  const [aytpStageLabel, setAytpStageLabel] = useState("");
  const [aytpNote, setAytpNote] = useState("");

  // House painting fields
  const [siteVisitCharges, setSiteVisitCharges] = useState(0);
  // True once the enquiry's real site-visit charge has been loaded. Until then
  // siteVisitCharges is the default 0, which would briefly show the
  // "Convert to Lead" button even on enquiries that actually have a charge.
  const [svcLoaded, setSvcLoaded] = useState(false);
  const [firstPaid, setFirstPaid] = useState(false);
  const [secondPaid, setSecondPaid] = useState(false);
  const [finalPaid, setFinalPaid] = useState(false);

  const [firstAmount, setFirstAmount] = useState(0);
  const [secondAmount, setSecondAmount] = useState(0);
  const [finalAmount, setFinalAmount] = useState(0);

  const [editingSiteVisit, setEditingSiteVisit] = useState(false);
  const [draftSiteVisit, setDraftSiteVisit] = useState("");

  const [showCityUnavailableModal, setShowCityUnavailableModal] = useState(false);
  const [cityUnavailableMsg, setCityUnavailableMsg] = useState("");

  // ✅ pricing mode
  // "backend" = keep backend saved discounted prices (no change rows)
  // "catalog" = discount removed after ANY edit; use original package prices (deepList totalAmount)
  const [pricingMode, setPricingMode] = useState("backend");

  // NEW: snapshot installment objects from backend (used for AYTP rules)
  const [hpPay, setHpPay] = useState({ first: {}, second: {}, final: {} });
  const [dcPay, setDcPay] = useState({ first: {}, final: {} });

  const bookingStatus =
    enquiry?.raw?.bookingDetails?.status || enquiry?.raw?.status || "Pending";

  const isPendingBooking = bookingStatus.toLowerCase() === "pending";
  // Lead mode (Ongoing Lead edit) bypasses the status whitelist so the
  // admin can fix lead details after a vendor has accepted. The
  // backend's update endpoint still validates and is the source of
  // truth — this just stops the inputs from being client-locked.
  const canEditServices =
    leadMode ||
    ALLOWED_SERVICE_EDIT_STATUSES.includes(bookingStatus.toLowerCase());

  // ---------------------------------------
  // Helpers
  // ---------------------------------------
  function n(v) {
    const x = Number(v);
    return Number.isFinite(x) ? x : 0;
  }

  function normStatus(s) {
    return String(s || "").toLowerCase().trim();
  }

  // ✅ If backend finalTotal is discounted, but service line prices are original,
  // normalize service prices so UI shows discounted prices (sum matches finalTotal)
  const normalizeServicePricesToFinal = (svcList = [], finalTotal = 0) => {
    try {
      const items = Array.isArray(svcList) ? [...svcList] : [];
      const FT = Number(finalTotal || 0);
      if (!(FT > 0) || items.length === 0) return items;

      const sum = items.reduce((a, s) => a + Number(s?.price || 0), 0);
      if (!(sum > 0)) return items;

      // If already matching, keep as is
      if (Math.round(sum) === Math.round(FT)) return items;

      const factor = FT / sum;

      let running = 0;
      const out = items.map((s) => {
        const p = Number(s?.price || 0);
        const scaled = Math.round(p * factor);
        running += scaled;
        return { ...s, price: String(scaled) };
      });

      // Fix rounding diff on last item
      const diff = FT - running;
      const lastIdx = out.length - 1;
      out[lastIdx] = {
        ...out[lastIdx],
        price: String(Math.max(0, Number(out[lastIdx].price || 0) + diff)),
      };

      return out;
    } catch {
      return svcList;
    }
  };

  const invalidateSlot = (reason = "user") => {
    if (!isPendingBooking) return;

    // ✅ Do NOT clear slot during initial modal load / auto sync
    if (reason === "auto" && initialSlotLoadedRef.current) return;

    setSlotDate("");
    setSlotTime("");
  };

  const isHousePaintingService = services.some(
    (s) => s.category?.toLowerCase() === "house painting",
  );

  // #3 — a House Painting enquiry (esp. a website one) may not have a stored
  // site-visit charge yet, so it shows ₹0. Fall back to the city's configured
  // Site Visit Charge so the edit page reflects the real value.
  useEffect(() => {
    if (!isHousePaintingService) return;
    // Admin has manually edited Site Visit Charges — respect their value
    // (including an intentional 0 for lead conversion); don't auto-fill.
    if (svcTouchedRef.current) return;
    if (Number(siteVisitCharges) > 0) return;
    const c = String(city || "").trim();
    if (!c) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${BASE_URL}/service/get-pricing-config/city/${encodeURIComponent(c)}`,
        );
        const data = await res.json();
        const cfg = Number(data?.data?.siteVisitCharge);
        if (!cancelled && Number.isFinite(cfg) && cfg > 0) {
          setSiteVisitCharges(cfg);
          setDraftSiteVisit(String(cfg));
        }
      } catch (e) {
        console.error("site-visit config fetch failed:", e);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHousePaintingService, siteVisitCharges, city]);

  const hasDeepCleaningService = services.some(
    (s) => (s.category || "").toLowerCase() === "deep cleaning",
  );

  const hasUnselectedDeepCleaningService = services.some(
    (s) => s.category?.toLowerCase() === "deep cleaning" && !s.serviceName,
  );

  const hasExistingDeepCleaningServiceFromBackend =
    initialServiceCount > 0 &&
    services.some(
      (s) =>
        s.category?.toLowerCase() === "deep cleaning" && s.serviceName?.trim(),
    );

  const hasServiceBeenModified = services.length !== initialServiceCount;

  const deepCleaningPackageIds = services
    .filter((s) => s.category?.toLowerCase() === "deep cleaning")
    .map((s) => {
      const pkg = findDeepPkg(deepList, s);
      return pkg?._id;
    })
    .filter(Boolean);

  // Refs
  const initialLoadRef = useRef(true);
  const initialSlotLoadedRef = useRef(false);
  // Once the admin manually touches Site Visit Charges (opens the editor or
  // applies a value), stop the city-config fallback from overwriting it — so
  // the admin can edit freely, including setting it to 0 to convert to lead.
  const svcTouchedRef = useRef(false);

  // ---------------------------------------
  // Form Valid
  // ---------------------------------------
  const isFormValid = (() => {
    if (!enquiry?.bookingId) return false;

    if (!customerName.trim()) return false;
    const ph = (customerPhone || "").trim();
    if (!ph || ph.length !== 10) return false;

    if (!houseFlatNumber.trim()) return false;
    if (!streetArea.trim()) return false;
    if (!city.trim()) return false;
    if (!location?.coordinates || location.coordinates.length !== 2) return false;

    if (!slotDate.trim()) return false;
    if (!slotTime.trim()) return false;

    if (!services || services.length === 0) return false;

    for (let i = 0; i < services.length; i++) {
      const s = services[i] || {};
      const cat = (s.category || "").toLowerCase().trim();

      if (!String(s.category || "").trim()) return false;

      if (cat !== "house painting") {
        if (!String(s.subCategory || "").trim()) return false;
        if (!String(s.serviceName || "").trim()) return false;
      }

      if (cat === "deep cleaning") {
        const price = Number(s.price || 0);
        if (!Number.isFinite(price) || price <= 0) return false;
      }
    }

    return true;
  })();

  // ---------------------------------------
  // Compute AYTP (unchanged)
  // ---------------------------------------
  function computeAYTPFromBackendInstallments({
    isHousePainting,
    finalTotal,
    paidAmount,
    hpPay,
    dcPay,
  }) {
    const FT = n(finalTotal);
    if (!(FT > 0)) return { amount: 0, label: "", note: "" };

    const firstP = isHousePainting ? hpPay?.first : dcPay?.first;
    const secondP = isHousePainting ? hpPay?.second : null;
    const finalP = isHousePainting ? hpPay?.final : dcPay?.final;

    const fStatus = normStatus(firstP?.status);
    const sStatus = normStatus(secondP?.status);
    const fnStatus = normStatus(finalP?.status);

    const fReq = n(firstP?.requestedAmount);
    const sReq = n(secondP?.requestedAmount);
    const fnReq = n(finalP?.requestedAmount);

    const fRem = n(firstP?.remaining);
    const sRem = n(secondP?.remaining);
    const fnRem = n(finalP?.remaining);

    const wait = (label) => ({
      amount: 0,
      label,
      note: `Wait for payment request for ${label.toLowerCase()}.`,
    });

    const showPendingOrPartial = ({ status, req, rem, label }) => {
      if (status === "pending" && req > 0) return { amount: req, label, note: "" };
      if (status === "partial" && rem > 0) return { amount: rem, label, note: "" };
      return wait(label);
    };

    if (isHousePainting) {
      if (fStatus !== "paid")
        return showPendingOrPartial({
          status: fStatus,
          req: fReq,
          rem: fRem,
          label: "First payment",
        });
      if (sStatus !== "paid")
        return showPendingOrPartial({
          status: sStatus,
          req: sReq,
          rem: sRem,
          label: "Second payment",
        });
      if (fnStatus !== "paid")
        return showPendingOrPartial({
          status: fnStatus,
          req: fnReq,
          rem: fnRem,
          label: "Final payment",
        });

      return { amount: 0, label: "All payments completed", note: "" };
    }

    if (fStatus !== "paid")
      return showPendingOrPartial({
        status: fStatus,
        req: fReq,
        rem: fRem,
        label: "First payment",
      });

    if (fnStatus !== "paid")
      return showPendingOrPartial({
        status: fnStatus,
        req: fnReq,
        rem: fnRem,
        label: "Final payment",
      });

    return { amount: 0, label: "All payments completed", note: "" };
  }

  // -------------------------------------------
  // LOAD ENQUIRY — DISCOUNT SAFE
  // -------------------------------------------
  useEffect(() => {
    if (!enquiry?.raw) return;

    try {
      const { customer, address, selectedSlot, service, bookingDetails, formName: fm } =
        enquiry.raw;

      setCustomerName(customer?.name || "");
      setCustomerPhone(normalizePhone(enquiry?.contact) || customer?.phone || "");
      setFormName(fm || enquiry?.formName || "");

      setHouseFlatNumber(address?.houseFlatNumber || "");
      setStreetArea(address?.streetArea || "");
      setLandMark(address?.landMark || "");
      setCity(address?.city || "");
      setLocation(address?.location || null);

      setSlotDate(selectedSlot?.slotDate || "");
      setSlotTime(selectedSlot?.slotTime || "");
      initialSlotLoadedRef.current = true;

      // Backend totals
      const backendFinal = Number(
        bookingDetails?.finalTotal ?? bookingDetails?.originalTotalAmount ?? 0,
      );
      const backendPaid = Number(bookingDetails?.paidAmount || 0);
      const backendBooking = Number(bookingDetails?.bookingAmount || 0);

      // ✅ pricing baseline: backend final (discounted)
      setPricingMode("backend");
      setCurrentBackendFinal(backendFinal);
      setServerFinalTotal(backendFinal);
      setOriginalFinalTotal(backendFinal);
      setDraftFinalTotal(String(backendFinal));
      setPaidAmount(String(backendPaid));
      setServerBookingAmount(backendBooking);

      // Load services from backend
      const loadedServices = (service || []).map((s) => {
        const raw = s || {};
        const priceVal = raw.price ?? raw.totalAmount ?? raw.amount ?? "";
        return {
          category: raw.category || "Deep Cleaning",
          subCategory: raw.subCategory || "",
          serviceName: raw.serviceName || raw.name || "",
          price: priceVal !== undefined ? String(priceVal) : "",
          bookingAmount: raw.bookingAmount || "",
          packageId: raw.packageId || null,
          coinDeduction: raw.coinDeduction ?? 0,
          teamMembersRequired: raw.teamMembersRequired ?? 0,
          duration: raw.duration ?? 0,
          quantity: raw.quantity ?? 1,
        };
      });

      const isHP = (service || []).some(
        (it) => it.category?.toLowerCase() === "house painting",
      );
      const isDC = (service || []).some(
        (it) => it.category?.toLowerCase() === "deep cleaning",
      );

      // ✅ If discount applied at create, backendFinal is discounted.
      // If service line prices are still original, normalize them so edit modal shows ONLY discount price.
      let finalLoadedServices = loadedServices;
      if (isDC && !isHP) {
        finalLoadedServices = normalizeServicePricesToFinal(loadedServices, backendFinal);
      }

      setServices(finalLoadedServices);
      setInitialServiceCount(service?.length || 0);

      // House painting info
      const svc = Number(bookingDetails?.siteVisitCharges || 0);
      setSiteVisitCharges(svc);
      setDraftSiteVisit(String(svc || 0));
      setSvcLoaded(true);

      const firstP = bookingDetails?.firstPayment || {};
      const secondP = bookingDetails?.secondPayment || {};
      const finalP = bookingDetails?.finalPayment || {};

      setHpPay({
        first: {
          status: firstP?.status,
          requestedAmount: n(firstP?.requestedAmount),
          remaining: n(firstP?.remaining),
          amount: n(firstP?.amount),
        },
        second: {
          status: secondP?.status,
          requestedAmount: n(secondP?.requestedAmount),
          remaining: n(secondP?.remaining),
          amount: n(secondP?.amount),
        },
        final: {
          status: finalP?.status,
          requestedAmount: n(finalP?.requestedAmount),
          remaining: n(finalP?.remaining),
          amount: n(finalP?.amount),
        },
      });

      setDcPay({
        first: {
          status: firstP?.status,
          requestedAmount: n(firstP?.requestedAmount),
          remaining: n(firstP?.remaining),
          amount: n(firstP?.amount),
        },
        final: {
          status: finalP?.status,
          requestedAmount: n(finalP?.requestedAmount),
          remaining: n(finalP?.remaining),
          amount: n(finalP?.amount),
        },
      });

      if (isHP) {
        setFirstPaid(bookingDetails?.firstPayment?.status === "paid");
        setSecondPaid(bookingDetails?.secondPayment?.status === "paid");
        setFinalPaid(bookingDetails?.finalPayment?.status === "paid");

        setFirstAmount(Number(bookingDetails?.firstPayment?.amount || 0));
        setSecondAmount(Number(bookingDetails?.secondPayment?.amount || 0));
        setFinalAmount(Number(bookingDetails?.finalPayment?.amount || 0));
      }

      // Lead mode AYTP on initial load: strictly from backend installment fields
      if (leadMode) {
        const calc = computeAYTPFromBackendInstallments({
          isHousePainting: isHP,
          finalTotal: backendFinal,
          paidAmount: backendPaid,
          hpPay: { first: firstP, second: secondP, final: finalP },
          dcPay: { first: firstP, final: finalP },
        });

        setRefundAmount(0);
        setAmountYetToPay(calc.amount);
        setAytpStageLabel(calc.label);
        setAytpNote(calc.note);
      }
    } catch (err) {
      console.error("Load enquiry error:", err);
    } finally {
      if (initialLoadRef.current) initialLoadRef.current = false;
    }
  }, [enquiry, leadMode]);

  // ---------------------------------------
  // Fetch deep cleaning packages by city
  // ---------------------------------------
  useEffect(() => {
    if (!show) return;

    const cityName = (city || "").trim();
    if (!cityName) {
      setDeepList([]);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(
          `${BASE_URL}/deeppackage/deep-cleaning-packages/by-city-name/${encodeURIComponent(
            cityName,
          )}`,
          { signal: controller.signal },
        );

        const data = await res.json();
        const list = Array.isArray(data?.data) ? data.data : [];
        setDeepList(list);

        if (list.length === 0) {
          setCityUnavailableMsg(
            `We are not available for ${cityName}. Please choose another location.`,
          );
          setShowCityUnavailableModal(true);
        }
      } catch (e) {
        if (e?.name === "AbortError") return;
        console.error("city wise deep packages fetch failed:", e);
        setDeepList([]);
        setCityUnavailableMsg("Unable to fetch packages for this city. Please try again.");
        setShowCityUnavailableModal(true);
      }
    })();

    return () => controller.abort();
  }, [show, city]);

  // ---------------------------------------
  // DeepList sync
  // ✅ DO NOT overwrite backend discounted prices on open
  // ✅ Only use catalog/original prices after user edits (pricingMode="catalog")
  // ---------------------------------------
  useEffect(() => {
    if (!show) return;

    setServices((prev) => {
      if (!Array.isArray(prev) || prev.length === 0) return prev;

      // no city packages => make deep cleaning invalid
      if (!deepList || deepList.length === 0) {
        const next = prev.map((s) => {
          if ((s.category || "").toLowerCase() !== "deep cleaning") return s;
          if (!s.serviceName?.trim()) return s;
          return {
            ...s,
            packageId: null,
            // keep price as-is in backend mode, but if user already edited then allow zeroing
            price: pricingMode === "catalog" ? "0" : s.price,
            coinDeduction: 0,
            teamMembersRequired: 0,
            duration: 0,
          };
        });

        invalidateSlot("auto");
        return next;
      }

      const next = prev.map((s) => {
        if ((s.category || "").toLowerCase() !== "deep cleaning") return s;
        if (!s.serviceName?.trim()) return s;

        const pkg = findDeepPkg(deepList, s);

        if (!pkg) {
          return {
            ...s,
            packageId: null,
            price: pricingMode === "catalog" ? "0" : s.price,
            coinDeduction: 0,
            teamMembersRequired: 0,
            duration: 0,
          };
        }

        return {
          ...s,
          subCategory: pkg.category,
          serviceName: pkg.name,
          packageId: pkg._id,

          coinDeduction: Number(pkg.coinsForVendor || 0),
          teamMembersRequired: Number(pkg.teamMembers || 0),
          duration: Number(pkg.durationMinutes || 0),

          // ✅ key behavior:
          // backend mode => keep current (discounted) price
          // catalog mode => use original package price
          price:
            pricingMode === "catalog"
              ? String(pkg.totalAmount || 0)
              : s.price && Number(s.price) > 0
                ? String(s.price)
                : String(pkg.totalAmount || 0),
        };
      });

      invalidateSlot("auto");

      // ✅ totals:
      // backend mode => totals MUST stay backendFinal unless user edited manually
      // catalog mode => totals should follow sum of service prices
      if (pricingMode === "catalog") {
        const sum = (next || []).reduce((acc, s) => acc + Number(s?.price || 0), 0);
        setServerFinalTotal(sum);
        if (!leadMode) setServerBookingAmount(Math.round(sum * 0.2));
        setDraftFinalTotal(String(sum));
      }

      return next;
    });

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepList, show, pricingMode]);

  // ---------------------------------------
  // Add / Remove / Change services
  // ---------------------------------------
  const addService = () => {
    if (!canEditServices) {
      alert("Service modification is not allowed for this booking status.");
      return;
    }
    // ✅ any edit removes discount
    setPricingMode("catalog");

    setServices((prev) => [
      ...prev,
      { category: "Deep Cleaning", subCategory: "", serviceName: "", price: "", bookingAmount: "" },
    ]);
  };

  const removeService = (idx) => {
    if (!canEditServices) {
      alert("Service modification is not allowed for this booking status.");
      return;
    }
    if (services.length === 1) {
      alert("At least one service must remain in the booking.");
      return;
    }

    // ✅ any edit removes discount
    setPricingMode("catalog");

    invalidateSlot("user");

    const currentServices = [...services];
    const removedPrice = Number(currentServices[idx]?.price || 0);
    const newServices = currentServices.filter((_, i) => i !== idx);
    const newFinalTotal = Math.max(0, Number(serverFinalTotal || 0) - removedPrice);

    setServices(newServices);
    setServerFinalTotal(newFinalTotal);
    if (!leadMode) setServerBookingAmount(Math.round(newFinalTotal * 0.2));
    setDraftFinalTotal(String(newFinalTotal));
  };

  const onServiceChange = (idx, field, value) => {
    if (!canEditServices) return;

    setServices((prev) => {
      const copy = [...prev];
      const oldPrice = Number(copy[idx]?.price || 0);

      copy[idx] = { ...copy[idx], [field]: field === "price" && value === "" ? "" : value };

      if (field === "subCategory") {
        // ✅ any edit removes discount
        setPricingMode("catalog");
        invalidateSlot("user");
      }

      if (field === "price") {
        // "manual" instead of "catalog": the DeepList-sync effect (deps
        // include pricingMode) rebuilds every service.price from the
        // catalog defaults whenever pricingMode === "catalog". Flipping
        // to "catalog" here would immediately stomp the user's just-typed
        // price back to pkg.totalAmount. "manual" still marks the row as
        // user-edited (hasAnyEdit covers it via current !== original) but
        // doesn't trigger the rebuild.
        setPricingMode("manual");
        const newPrice = Number(value || 0);
        const diff = newPrice - oldPrice;
        if (diff !== 0 && !initialLoadRef.current) {
          setServerFinalTotal((prevTotal) => {
            const newTotal = Number(prevTotal || 0) + diff;
            if (!leadMode) setServerBookingAmount(Math.round(newTotal * 0.2));
            setDraftFinalTotal(String(newTotal));
            return newTotal;
          });
        }
      }

      return copy;
    });
  };

  const handleServiceSelection = (idx, selectedServiceName) => {
    if (!canEditServices) {
      alert("Package cannot be changed for this booking status.");
      return;
    }

    // ✅ any edit removes discount
    setPricingMode("catalog");
    invalidateSlot("user");

    // Same name exists under several subcategories — use the row's own one.
    const selectedService = findDeepPkg(deepList, {
      subCategory: services[idx]?.subCategory,
      serviceName: selectedServiceName,
    });

    if (!selectedService) return;

    const newPrice = Number(selectedService.totalAmount || selectedService.price || 0);
    const currentPrice = Number(services[idx]?.price || 0);
    const diff = newPrice - currentPrice;

    setServices((prev) => {
      const copy = [...prev];
      copy[idx] = {
        ...copy[idx],
        serviceName: selectedServiceName,
        price: String(newPrice),
        packageId: selectedService._id,
      };
      return copy;
    });

    if (diff !== 0 && !initialLoadRef.current) {
      setServerFinalTotal((prevTotal) => {
        const newTotal = Number(prevTotal || 0) + diff;
        if (!leadMode) setServerBookingAmount(Math.round(newTotal * 0.2));
        setDraftFinalTotal(String(newTotal));
        return newTotal;
      });
    }
  };

  // ---------------------------------------
  // Manual Final Total edit apply
  // ✅ manual edit removes discount (catalog mode)
  // ---------------------------------------
  const applyManualFinalTotal = () => {
    const manualValue = Number(draftFinalTotal || 0);

    if (!Number.isFinite(manualValue) || manualValue < 0) {
      alert("Final total must be a positive number");
      return;
    }

    // "manual" instead of "catalog". setPricingMode("catalog") used to
    // run here, but the DeepList-sync effect (deps include pricingMode)
    // rebuilds services from catalog and recomputes serverFinalTotal
    // as their sum whenever pricingMode is "catalog" — so this manual
    // override was being overwritten by the catalog sum on the very
    // next render. "manual" doesn't trigger that branch and the
    // hasAnyEdit indicator still flips on via `current !== original`.
    setPricingMode("manual");

    setServerFinalTotal(manualValue);
    if (!leadMode) setServerBookingAmount(Math.round(manualValue * 0.2));
    setEditingFinal(false);
  };

  // ---------------------------------------
  // Manual Site Visit apply (unchanged)
  // ---------------------------------------
  const applyManualSiteVisit = () => {
    const v = Number(draftSiteVisit || 0);

    if (!Number.isFinite(v) || v < 0) {
      alert("Site visit charges must be a valid number");
      return;
    }

    svcTouchedRef.current = true;
    setSiteVisitCharges(v);
    setServices((prev) =>
      prev.map((s) =>
        (s.category || "").toLowerCase() === "house painting" ? { ...s, price: String(v) } : s,
      ),
    );

    setEditingSiteVisit(false);
  };

  // ---------------------------------------
  // Address / Slot Select
  // ---------------------------------------
  const handleAddressSelect = (addressObj) => {
    if (!addressObj) return;

    const newCity = addressObj.city || "";
    const oldCity = city || "";
    if (newCity.trim() && newCity.trim().toLowerCase() !== oldCity.trim().toLowerCase()) {
      // ✅ any edit removes discount
      setPricingMode("catalog");
    }

    invalidateSlot("user");

    setHouseFlatNumber(addressObj.houseFlatNumber || "");
    setStreetArea(
      addressObj.streetArea || addressObj.formattedAddress || addressObj.addr || "",
    );
    setLandMark(addressObj.landMark || addressObj.landmark || "");
    setCity(newCity);

    const lat = addressObj.latLng?.lat ?? addressObj.lat;
    const lng = addressObj.latLng?.lng ?? addressObj.lng;

    if (lat != null && lng != null) {
      setLocation({ type: "Point", coordinates: [lng, lat] });
    }
  };

  const handleSlotSelect = ({ slotDate: sd, slotTime: st }) => {
    if (sd) setSlotDate(sd);
    if (st) setSlotTime(st);
  };

  // ---------------------------------------
  // Local UI flags for address/time modals
  // ---------------------------------------
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [showTimeModal, setShowTimeModal] = useState(false);

  const canShowFinalTotalEdit = Number(serverFinalTotal) > 0 && Number(serverFinalTotal) !== Number(paidAmount);

  // ✅ Change detection
  const original = Number(currentBackendFinal || 0);
  const current = Number(serverFinalTotal || 0);
  const hasAnyEdit = pricingMode === "catalog" || current !== original || editingFinal;
  const totalChange = current - original;

  // Check if the first payment status is paid and matches the requested amount
  const isFirstPaymentComplete =
    enquiry?.raw?.bookingDetails?.firstPayment?.status === "paid" &&
    enquiry?.raw?.bookingDetails?.firstPayment?.amount ===
      enquiry?.raw?.bookingDetails?.firstPayment?.requestedAmount;

  // -------------------------------------------------------
  // HANDLE SAVE (unchanged except pricingMode influences sent finalTotal)
  // -------------------------------------------------------
  const handleSave = async (convertToLead = false) => {
    if (!enquiry?.bookingId) return;

    try {
      if (!customerName.trim()) return alert("Customer name is required");
      if (!customerPhone.trim() || customerPhone.length !== 10)
        return alert("Valid phone number is required");

      if (!houseFlatNumber.trim()) return alert("House/Flat number is required");
      if (!streetArea.trim()) return alert("Street/Area is required");
      if (!city.trim()) return alert("City is required");
      if (!location?.coordinates) return alert("Location coordinates are required");

      if (!slotDate.trim()) return alert("Slot date is required");
      if (!slotTime.trim()) return alert("Slot time is required");

      if (services.length === 0) return alert("At least one service must be added.");

      for (let i = 0; i < services.length; i++) {
        const s = services[i];
        if (!s.category?.trim()) return alert(`Service ${i + 1}: Category is required`);
        if (s.category.toLowerCase() !== "house painting") {
          if (!s.subCategory?.trim())
            return alert(`Service ${i + 1}: Subcategory is required`);
          if (!s.serviceName?.trim())
            return alert(`Service ${i + 1}: Service Name is required`);
        }
        if (s.category.toLowerCase() === "deep cleaning") {
          if (!s.price || Number(s.price) <= 0)
            return alert(`Service ${i + 1}: Valid price required for Deep Cleaning`);
        }
      }

      setSaving(true);

      const addressPayload = {
        houseFlatNumber,
        streetArea,
        landMark,
        city,
        location: { type: "Point", coordinates: location.coordinates },
      };

      const slotPayload = { slotDate, slotTime };

      const normalizedServices = services.map((s) => {
        const deepPkg = findDeepPkg(deepList, s);

        return {
          category: s.category,
          subCategory: s.subCategory,
          serviceName: s.serviceName,

          price: Number(s.price || 0),
          quantity: s.quantity ?? 1,
          coinDeduction: s.coinDeduction ?? deepPkg?.coinsForVendor ?? 0,
          teamMembersRequired: s.teamMembersRequired ?? deepPkg?.teamMembers ?? 0,
          duration: s.duration ?? deepPkg?.durationMinutes ?? 0,
          bookingAmount: s.bookingAmount ?? deepPkg?.bookingAmount ?? 0,
          packageId: s.packageId ?? deepPkg?._id ?? null,
        };
      });

      normalizedServices.forEach((s, idx) => {
        if ((s.category || "").toLowerCase() === "deep cleaning" && !s.packageId) {
          throw new Error(`Service ${idx + 1} is missing package mapping`);
        }
      });

      const adjustmentAmount = Math.abs(current - original);
      const scopeType = current > original ? "Added" : "Reduced";
      const approvedBy = scopeType === "Added" ? "customer" : "admin";
      const currentTime = new Date().toISOString();

      let priceChange = null;
      if (hasAnyEdit && adjustmentAmount > 0) {
        priceChange = {
          adjustmentAmount,
          proposedTotal: current,
          reason: "",
          scopeType,
          status: "approved",
          requestedBy: "admin",
          requestedAt: currentTime,
          approvedBy,
          approvedAt: currentTime,
        };
      }

      const bookingDetailsPayload = {
        finalTotal: current,
        bookingAmount: serverBookingAmount,
        paidAmount: Number(paidAmount),
        ...(priceChange && { priceChange }),
      };

      if (isHousePaintingService) {
        bookingDetailsPayload.siteVisitCharges = Number(siteVisitCharges || 0);
      }

      const finalPayload = {
        customer: {
          name: customerName,
          phone: customerPhone,
          customerId: enquiry?.raw?.customer?.customerId,
        },
        service: normalizedServices,
        bookingDetails: bookingDetailsPayload,
        address: addressPayload,
        selectedSlot: slotPayload,
        formName,
      };

      const endpoint = leadMode
        ? `${BASE_URL}/bookings/update-user-booking/${enquiry.bookingId}`
        : `${BASE_URL}/bookings/update-user-enquiry/${enquiry.bookingId}`;

      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(finalPayload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Update failed.");

      // Convert to Lead: the edits (incl. siteVisitCharges=0) are now saved;
      // flip the enquiry into a lead. The backend's status endpoint also
      // REMOVES the "New Enquiry" admin notification on this transition (#11),
      // so it can no longer reopen a stale enquiry page.
      if (convertToLead) {
        const convRes = await fetch(
          `${BASE_URL}/bookings/${enquiry.bookingId}/status`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ field: "isEnquiry", value: false }),
          },
        );
        const convData = await convRes.json().catch(() => ({}));
        if (!convRes.ok || convData?.success === false) {
          throw new Error(convData?.message || "Convert to lead failed.");
        }
      }

      onUpdated?.(data?.booking);
      onClose?.();
    } catch (err) {
      alert(err?.message || "Error updating enquiry.");
    } finally {
      setSaving(false);
    }
  };

  // -------------------------------------------------------
  // Payment Summary UI (Enquiry + Lead)
  // -------------------------------------------------------
  const PaymentSummarySection = () => {
    const isDeepCleaning = services.some(
      (s) => s.category?.toLowerCase() === "deep cleaning",
    );

    return (
      <div
        className="mt-3 p-3"
        style={{
          background: "#f8f9fa",
          borderRadius: 8,
          border: "1px solid #e3e3e3",
        }}
      >
        <h6 style={{ marginBottom: 10 }}>Payment Summary</h6>

        {/* HOUSE PAINTING ENQUIRY */}
        {isHousePaintingService && !leadMode && (
          <div
            className="d-flex justify-content-between mb-2"
            style={{ alignItems: "center" }}
          >
            <span>Site Visit Charges:</span>

            {editingSiteVisit ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Form.Control
                  type="text"
                  inputMode="numeric"
                  size="sm"
                  value={draftSiteVisit}
                  onChange={(e) => {
                    // Digits only, kept as a plain string. A controlled
                    // type="number" input was fighting the browser's number
                    // normalisation and blocking edits; a filtered text input
                    // lets the admin clear it and type freely (incl. 0).
                    const cleaned = String(e.target.value).replace(/[^\d]/g, "");
                    setDraftSiteVisit(cleaned);
                  }}
                  placeholder="0"
                  style={{ width: 120 }}
                />
                <FaCheck style={{ cursor: "pointer", color: "green" }} onClick={applyManualSiteVisit} />
                <ImCancelCircle
                  style={{ cursor: "pointer", color: "red" }}
                  onClick={() => {
                    setDraftSiteVisit(String(siteVisitCharges || 0));
                    setEditingSiteVisit(false);
                  }}
                />
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <strong>₹{siteVisitCharges}</strong>
                {canEditServices && (
                  <FaEdit
                    style={{ cursor: "pointer", color: "#7F6663" }}
                    onClick={() => {
                      svcTouchedRef.current = true;
                      setDraftSiteVisit(String(siteVisitCharges || 0));
                      setEditingSiteVisit(true);
                    }}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* DEEP CLEANING ENQUIRY (leadMode=false) */}
        {isDeepCleaning && !isHousePaintingService && !leadMode && (
          <>
            <div className="d-flex justify-content-between mb-1">
              <span>Original Total Amount:</span>
              <strong>₹{original}</strong>
            </div>

            {hasAnyEdit && totalChange !== 0 && (
              <div className="d-flex justify-content-between mb-2">
                <span>Total Change:</span>
                <strong style={{ color: totalChange < 0 ? "red" : "green" }}>
                  {totalChange < 0 ? "-" : "+"}₹{Math.abs(totalChange)}
                </strong>
              </div>
            )}

            <div className="d-flex justify-content-between mb-2" style={{ alignItems: "center" }}>
              <span>{hasAnyEdit ? "New Total Amount:" : "Total Amount:"}</span>

              {editingFinal ? (
                // Inline editor — toggled by the pencil. Was missing in
                // enquiry mode (was only rendered in lead mode), so the
                // pencil click flipped editingFinal=true silently and
                // the user saw no input — looked like the edit was
                // broken. Mirrors the lead-mode editor below.
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Form.Control
                    type="number"
                    size="sm"
                    value={draftFinalTotal}
                    onChange={(e) => setDraftFinalTotal(e.target.value)}
                    style={{ width: 120 }}
                  />
                  <FaCheck
                    style={{ cursor: "pointer", color: "green" }}
                    onClick={applyManualFinalTotal}
                  />
                  <ImCancelCircle
                    style={{ cursor: "pointer", color: "red" }}
                    onClick={() => {
                      setDraftFinalTotal(String(serverFinalTotal));
                      setEditingFinal(false);
                    }}
                  />
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong style={{ color: "#007a0a" }}>₹{current}</strong>

                  {canShowFinalTotalEdit && (
                    <FaEdit
                      style={{ cursor: "pointer", color: "#7F6663" }}
                      onClick={() => {
                        setDraftFinalTotal(String(serverFinalTotal));
                        setEditingFinal(true);
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            <div className="d-flex justify-content-between mb-2">
              <span>Booking Amount (20% of Final Total):</span>
              <strong>₹{serverBookingAmount}</strong>
            </div>
          </>
        )}

        {/* LEAD MODE */}
        {leadMode &&
          (isFirstPaymentComplete ? (
            <>
              <div className="d-flex justify-content-between mb-1">
                <span>Original Total Amount:</span>
                <strong>₹{original}</strong>
              </div>

              {hasAnyEdit && totalChange !== 0 && (
                <div className="d-flex justify-content-between mb-2">
                  <span>Total Change:</span>
                  <strong style={{ color: totalChange < 0 ? "red" : "green" }}>
                    {totalChange < 0 ? "-" : "+"}₹{Math.abs(totalChange)}
                  </strong>
                </div>
              )}

              <div className="d-flex justify-content-between mb-2" style={{ alignItems: "center" }}>
                <span>{hasAnyEdit ? "New Total Amount:" : "Total Amount:"}</span>

                {editingFinal ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Form.Control
                      type="number"
                      size="sm"
                      value={draftFinalTotal}
                      onChange={(e) => setDraftFinalTotal(e.target.value)}
                      style={{ width: 120 }}
                    />
                    <FaCheck style={{ cursor: "pointer", color: "green" }} onClick={applyManualFinalTotal} />
                    <ImCancelCircle
                      style={{ cursor: "pointer", color: "red" }}
                      onClick={() => {
                        setDraftFinalTotal(String(serverFinalTotal));
                        setEditingFinal(false);
                      }}
                    />
                  </div>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong style={{ color: "#007a0a" }}>₹{current}</strong>
                    {canShowFinalTotalEdit && (
                      <FaEdit
                        style={{ cursor: "pointer", color: "#7F6663" }}
                        onClick={() => {
                          setDraftFinalTotal(String(serverFinalTotal));
                          setEditingFinal(true);
                        }}
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="d-flex justify-content-between mb-2">
                <span>Amount Paid:</span>
                <strong>₹{paidAmount}</strong>
              </div>

              {aytpNote ? (
                <div className="mb-2" style={{ color: "#b26b00", fontSize: 12 }}>
                  {aytpNote}
                </div>
              ) : null}

              {refundAmount > 0 ? (
                <div className="d-flex justify-content-between mt-2">
                  <span style={{ color: "red" }}>Refund Amount:</span>
                  <strong style={{ color: "red" }}>₹{refundAmount}</strong>
                </div>
              ) : (
                <div className="d-flex justify-content-between mt-2">
                  <div>
                    <span>Amount Yet To Pay:</span>
                    <br />
                    {aytpNote === "" && <small>{aytpStageLabel}</small>}
                  </div>
                  <strong>₹{amountYetToPay}</strong>
                </div>
              )}
            </>
          ) : isHousePaintingService && siteVisitCharges > 0 ? (
            <div className="d-flex justify-content-between mb-1">
              <span>Site Visit Charge:</span>
              <strong>₹{siteVisitCharges}</strong>
            </div>
          ) : null)}
      </div>
    );
  };

  // -------------------------------------------------------
  // MAIN JSX
  // -------------------------------------------------------
  return (
    <>
      <Modal show={show} onHide={onClose} size="lg" centered enforceFocus={false}>
        <Modal.Header closeButton>
          <Modal.Title style={{ fontSize: 16 }}>{title || "Edit Enquiry"}</Modal.Title>
        </Modal.Header>

        <Modal.Body style={{ fontSize: 13 }}>
          {/* All identity / address / slot fields used to be `readOnly`,
              which made the Edit Lead modal a noop on Ongoing Leads
              (admins could open it but couldn't change anything). They
              now accept input; the "Change Address" and "Change Date &
              Slot" buttons are also shown in leadMode so structured
              edits still go through the address picker and slot picker
              when the admin needs Google-geocoded coords or a vendor-
              validated time. */}
          {/* CUSTOMER */}
          <h6 className="mb-2">Customer *</h6>
          <Row className="g-2 mb-3">
            <Col md={6}>
              <Form.Label>Name</Form.Label>
              <Form.Control
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                size="sm"
              />
            </Col>
            <Col md={6}>
              <Form.Label>Phone *</Form.Label>
              <InputGroup size="sm">
                <InputGroup.Text>+91</InputGroup.Text>
                <Form.Control
                  value={customerPhone}
                  onChange={(e) =>
                    setCustomerPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                />
              </InputGroup>
            </Col>
          </Row>

          {/* ADDRESS */}
          {(isPendingBooking || leadMode) && (
            <div className="d-flex justify-content-between mb-2">
              <h6 className="mb-0">Address *</h6>
              <Button variant="outline-secondary" size="sm" onClick={() => setShowAddressModal(true)}>
                Change Address
              </Button>
            </div>
          )}

          <Row className="g-2 mb-3">
            <Col md={4}>
              <Form.Label>House / Flat No.</Form.Label>
              <Form.Control
                value={houseFlatNumber}
                onChange={(e) => setHouseFlatNumber(e.target.value)}
                size="sm"
              />
            </Col>
            <Col md={4}>
              <Form.Label>Street / Area</Form.Label>
              <Form.Control
                value={streetArea}
                onChange={(e) => setStreetArea(e.target.value)}
                size="sm"
              />
            </Col>
            <Col md={4}>
              <Form.Label>Landmark</Form.Label>
              <Form.Control
                value={landMark}
                onChange={(e) => setLandMark(e.target.value)}
                size="sm"
              />
            </Col>
          </Row>

          <Row className="g-2 mb-3">
            <Col md={4}>
              <Form.Label>City</Form.Label>
              <Form.Control
                value={city}
                onChange={(e) => setCity(e.target.value)}
                size="sm"
              />
            </Col>
          </Row>

          {/* SLOT — show the slot picker whenever the enquiry is editable
              (pending / rescheduled / customer unreachable / lead mode), so an
              admin-generated enquiry can change its slot just like a website
              one (#6). */}
          {(canEditServices || isPendingBooking || leadMode) && (
            <div className="d-flex justify-content-between mb-2">
              <div className="d-flex flex-column mb-2">
                <div className="d-flex justify-content-between align-items-center">
                  <h6 className="mb-0">Selected Slot</h6>
                </div>
                <small className="text-muted">
                  Any modification in address and packages can lead you to select a new available slot.
                </small>
              </div>

              <Button
                variant="outline-secondary"
                size="sm"
                onClick={() => {
                  try {
                    if (hasExistingDeepCleaningServiceFromBackend && !hasServiceBeenModified) {
                      setShowTimeModal(true);
                      return;
                    }

                    if (hasUnselectedDeepCleaningService) {
                      alert("Please select a deep cleaning service before choosing a slot.");
                      return;
                    }

                    if (hasDeepCleaningService && deepCleaningPackageIds.length === 0) {
                      alert("Selected service is not linked to a valid package.");
                      return;
                    }

                    setShowTimeModal(true);
                  } catch (e) {
                    console.error(e);
                    alert("Unable to open slot picker. Please try again.");
                  }
                }}
              >
                Change Date & Slot
              </Button>
            </div>
          )}

          <Row className="g-2 mb-3">
            <Col md={6}>
              <Form.Label>Date</Form.Label>
              <Form.Control
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                size="sm"
                placeholder="YYYY-MM-DD"
              />
            </Col>
            <Col md={6}>
              <Form.Label>Time</Form.Label>
              <Form.Control
                value={slotTime}
                onChange={(e) => setSlotTime(e.target.value)}
                size="sm"
                placeholder="e.g. 10:00 AM"
              />
            </Col>
          </Row>

          {/* SERVICES */}
          <div className="d-flex justify-content-between mb-2">
            <h6 className="mb-0">Services</h6>
            {!isHousePaintingService && (
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={addService}
                disabled={!canEditServices}
              >
                + Add Service
              </Button>
            )}
          </div>

          {services.map((s, idx) => {
            const isDC = s.category?.toLowerCase() === "deep cleaning";
            const isHP = s.category?.toLowerCase() === "house painting";

            const filteredNames = deepList
              .filter((item) => norm(item.category) === norm(s.subCategory))
              .map((item) => ({
                label: item.name,
                value: item.name,
                price: item.totalAmount,
              }));

            const categoryOptions = [
              ...new Map(deepList.map((i) => [norm(i.category), i.category])).values(),
            ];
            // Pending points #2 — show the saved subcategory/package even when
            // its casing differs from the list ("Furnished Apartment").
            const subCategoryValue =
              categoryOptions.find((c) => norm(c) === norm(s.subCategory)) ||
              s.subCategory;
            const serviceNameValue =
              filteredNames.find((i) => norm(i.value) === norm(s.serviceName))
                ?.value || s.serviceName;

            return (
              <Row key={idx} className="g-2 mb-3 align-items-end">
                <Col md={isHP ? 12 : 3}>
                  <Form.Label className="mb-1">Category *</Form.Label>
                  <Form.Control value={s.category} disabled size="sm" />
                </Col>

                {!isHP && (
                  <Col md={3}>
                    <Form.Label className="mb-1">Subcategory</Form.Label>
                    <Form.Select
                      size="sm"
                      value={subCategoryValue}
                      disabled={!canEditServices}
                      onChange={(e) => onServiceChange(idx, "subCategory", e.target.value)}
                    >
                      <option value="">Select Category *</option>
                      {categoryOptions.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                )}

                {!isHP && (
                  <Col md={3}>
                    <Form.Label className="mb-1">Service Name *</Form.Label>
                    <Form.Select
                      size="sm"
                      value={serviceNameValue}
                      disabled={!canEditServices}
                      onChange={(e) => handleServiceSelection(idx, e.target.value)}
                    >
                      <option value="">Select Service *</option>
                      {filteredNames.map((i) => (
                        <option key={i.value} value={i.value}>
                          {i.label}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                )}

                {/* #6 — the House Painting "Site Visit (₹)" box next to Category
                    is removed; the effective Site Visit charge is the one in the
                    Payment Summary below (editing this box changed nothing). For
                    Deep Cleaning the per-service Price stays. */}
                {!isHP && (
                  <Col md={2}>
                    <Form.Label className="mb-1">Price (₹)</Form.Label>
                    <Form.Control
                      size="sm"
                      type="number"
                      value={s.price}
                      onChange={(e) => onServiceChange(idx, "price", e.target.value)}
                      disabled={!canEditServices}
                    />
                  </Col>
                )}

                {!isHP && (
                  <Col md={1} className="text-end">
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={() => removeService(idx)}
                      disabled={!canEditServices}
                    >
                      ×
                    </Button>
                  </Col>
                )}
              </Row>
            );
          })}

          <Row className="mt-3">
            <Col md={3}>
              <Form.Label>Form Name *</Form.Label>
              <Form.Control value={formName} size="sm" disabled />
            </Col>
          </Row>
        </Modal.Body>

        {/* PAYMENT SUMMARY */}
        {PaymentSummarySection()}

        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => handleSave(false)}
            disabled={saving || !isFormValid}
          >
            {saving ? "Saving..." : "Save Changes"}
          </Button>
          {/* Convert to Lead — shown for a House Painting enquiry once the
              Site Visit Charges are set to 0 (site visit done). Saves the
              edits and flips the enquiry into a lead in one step; the backend
              also drops the stale "New Enquiry" notification (#11). */}
          {svcLoaded &&
            !leadMode &&
            isHousePaintingService &&
            Number(siteVisitCharges) === 0 && (
              <Button
                variant="success"
                onClick={() => handleSave(true)}
                disabled={saving || !isFormValid}
              >
                {saving ? "Please wait..." : "Convert to Lead"}
              </Button>
            )}
        </Modal.Footer>
      </Modal>

      {/* ADDRESS MODAL */}
      {showAddressModal && (
        <AddressPickerModal
          initialAddress={streetArea}
          initialHouseFlatNumber={houseFlatNumber || ""}
          initialLandmark={landMark || ""}
          initialCity={city || ""}
          initialLatLng={
            location
              ? { lat: location.coordinates[1], lng: location.coordinates[0] }
              : undefined
          }
          onClose={() => setShowAddressModal(false)}
          onSelect={handleAddressSelect}
          bookingId={enquiry?.bookingId}
        />
      )}

      {/* TIME MODAL */}
      {showTimeModal && (
        <TimePickerModal
          onClose={() => setShowTimeModal(false)}
          onSelect={handleSlotSelect}
          serviceType={hasDeepCleaningService ? "deep_cleaning" : "house_painting"}
          city={city}
          packageId={hasDeepCleaningService ? deepCleaningPackageIds : []}
          coordinates={{
            lat: location?.coordinates?.[1],
            lng: location?.coordinates?.[0],
          }}
        />
      )}

      {/* CITY UNAVAILABLE MODAL */}
      <Modal
        show={showCityUnavailableModal}
        onHide={() => setShowCityUnavailableModal(false)}
        centered
        backdrop="static"
        keyboard={false}
      >
        <Modal.Body style={{ padding: 0, borderRadius: 14, overflow: "hidden" }}>
          <div
            style={{
              padding: "14px 16px",
              background: "linear-gradient(90deg, #fff3cd, #ffffff)",
              borderBottom: "1px solid #f1f1f1",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: "#ffe8a1",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 18,
                }}
              >
                ⚠️
              </div>

              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: "#5c3b00" }}>
                  Service Not Available
                </div>
                <div style={{ fontSize: 12, color: "#8a5a00" }}>
                  Please choose another location
                </div>
              </div>
            </div>

            <Button
              variant="light"
              size="sm"
              onClick={() => setShowCityUnavailableModal(false)}
              style={{
                borderRadius: 10,
                border: "1px solid #eee",
                padding: "6px 10px",
                fontWeight: 600,
              }}
            >
              ✕
            </Button>
          </div>

          <div style={{ padding: "14px 16px" }}>
            <div
              style={{
                fontSize: 13,
                color: "#333",
                background: "#f8f9fa",
                border: "1px solid #eee",
                borderRadius: 12,
                padding: "12px 12px",
              }}
            >
              {cityUnavailableMsg}
            </div>

            <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <Button
                variant="outline-secondary"
                onClick={() => setShowCityUnavailableModal(false)}
                style={{ borderRadius: 10, padding: "8px 14px", fontWeight: 600 }}
              >
                Close
              </Button>
            </div>
          </div>
        </Modal.Body>
      </Modal>
    </>
  );
}


// /* ===== FILE: EditEnquiryModal.jsx (FULL UPDATED) ===== */
// import React, { useEffect, useState, useRef } from "react";
// import { Modal, Button, Form, Row, Col, InputGroup } from "react-bootstrap";
// import AddressPickerModal from "./AddressPickerModal";
// import TimePickerModal from "./TimePickerModal";
// import { BASE_URL } from "../utils/config";
// import { ImCancelCircle } from "react-icons/im";
// import { FaCheck } from "react-icons/fa6";
// import { FaEdit } from "react-icons/fa";

// const normalizePhone = (s = "") => s.replace(/[^\d]/g, "").replace(/^91/, "");

// const ALLOWED_SERVICE_EDIT_STATUSES = [
//   "pending",
//   "confirmed",
//   "rescheduled",
//   "customer unreachable",
// ];
// const norm = (v = "") => String(v).toLowerCase().trim();

// const EditEnquiryModal = ({
//   show,
//   onClose,
//   enquiry,
//   onUpdated,
//   title,
//   leadMode = false,
// }) => {
//   const [saving, setSaving] = useState(false);

//   const [customerName, setCustomerName] = useState("");
//   const [customerPhone, setCustomerPhone] = useState("");

//   const [formName, setFormName] = useState("");

//   const [houseFlatNumber, setHouseFlatNumber] = useState("");
//   const [streetArea, setStreetArea] = useState("");
//   const [landMark, setLandMark] = useState("");
//   const [city, setCity] = useState("");
//   const [location, setLocation] = useState(null);

//   const [slotDate, setSlotDate] = useState("");
//   const [slotTime, setSlotTime] = useState("");

//   const [services, setServices] = useState([]);
//   const [initialServiceCount, setInitialServiceCount] = useState(0);

//   const [status, setStatus] = useState("Pending");
//   const [paymentMethod, setPaymentMethod] = useState("Cash");
//   const [paymentStatus, setPaymentStatus] = useState("Unpaid");

//   const [paidAmount, setPaidAmount] = useState("");

//   const [deepList, setDeepList] = useState([]);

//   const [editingFinal, setEditingFinal] = useState(false);
//   const [draftFinalTotal, setDraftFinalTotal] = useState("");

//   const [serverFinalTotal, setServerFinalTotal] = useState(0);
//   const [originalFinalTotal, setOriginalFinalTotal] = useState(0);
//   const [currentBackendFinal, setCurrentBackendFinal] = useState(0); // backend finalTotal snapshot

//   const [serverBookingAmount, setServerBookingAmount] = useState(0);

//   // AYTP + refund for lead mode only
//   const [amountYetToPay, setAmountYetToPay] = useState(0);
//   const [refundAmount, setRefundAmount] = useState(0);

//   // NEW: show which installment is due + helper note (payment request not sent)
//   const [aytpStageLabel, setAytpStageLabel] = useState("");
//   const [aytpNote, setAytpNote] = useState("");

//   // House painting fields
//   const [siteVisitCharges, setSiteVisitCharges] = useState(0);
//   const [firstPaid, setFirstPaid] = useState(false);
//   const [secondPaid, setSecondPaid] = useState(false);
//   const [finalPaid, setFinalPaid] = useState(false);

//   const [firstAmount, setFirstAmount] = useState(0);
//   const [secondAmount, setSecondAmount] = useState(0);
//   const [finalAmount, setFinalAmount] = useState(0);

//   const [editingSiteVisit, setEditingSiteVisit] = useState(false);
//   const [draftSiteVisit, setDraftSiteVisit] = useState("");

//   // NEW: snapshot installment objects from backend (used for AYTP rules)
//   const [hpPay, setHpPay] = useState({
//     first: {},
//     second: {},
//     final: {},
//   });
//   const [dcPay, setDcPay] = useState({
//     first: {},
//     final: {},
//   });

//   const bookingStatus =
//     enquiry?.raw?.bookingDetails?.status || enquiry?.raw?.status || "Pending";

//   const isPendingBooking = bookingStatus.toLowerCase() === "pending";

//   const canEditServices = ALLOWED_SERVICE_EDIT_STATUSES.includes(
//     bookingStatus.toLowerCase(),
//   );

//   const invalidateSlot = () => {
//     if (isPendingBooking) {
//       setSlotDate("");
//       setSlotTime("");
//     }
//   };

//   const isHousePaintingService = services.some(
//     (s) => s.category?.toLowerCase() === "house painting",
//   );

//   const hasDeepCleaningService = services.some(
//     (s) => (s.category || "").toLowerCase() === "deep cleaning",
//   );

//   const hasUnselectedDeepCleaningService = services.some(
//     (s) => s.category?.toLowerCase() === "deep cleaning" && !s.serviceName,
//   );

//   const hasExistingDeepCleaningServiceFromBackend =
//     initialServiceCount > 0 &&
//     services.some(
//       (s) =>
//         s.category?.toLowerCase() === "deep cleaning" && s.serviceName?.trim(),
//     );

//   const hasServiceBeenModified = services.length !== initialServiceCount;

//   // Refs to track service changes
//   const serviceUpdatesRef = useRef(new Set());
//   const initialLoadRef = useRef(true);

//   const deepCleaningPackageIds = services
//     .filter((s) => s.category?.toLowerCase() === "deep cleaning")
//     .map((s) => {
//       const pkg = deepList.find(
//         (d) => d.name === s.serviceName || d.serviceName === s.serviceName,
//       );
//       return pkg?._id;
//     })
//     .filter(Boolean);

//   /* ===========================
//      HOISTED HELPERS (USED EARLY)
//   ============================ */
//   function n(v) {
//     const x = Number(v);
//     return Number.isFinite(x) ? x : 0;
//   }

//   function normStatus(s) {
//     return String(s || "")
//       .toLowerCase()
//       .trim();
//   }

//   /**
//    * Initial modal load calculation:
//    * Use backend payment fields:
//    * - Pending => requestedAmount
//    * - Partial => remaining
//    * - Paid => move to next installment
//    * If requestedAmount is 0 (request not sent) => show note + (finalTotal - paidAmount)
//    */
//   function computeAYTPFromBackendInstallments({
//     isHousePainting,
//     finalTotal,
//     paidAmount,
//     hpPay,
//     dcPay,
//   }) {
//     const FT = n(finalTotal);
//     const PAID = n(paidAmount);

//     if (!(FT > 0)) return { amount: 0, label: "", note: "" };

//     const firstP = isHousePainting ? hpPay?.first : dcPay?.first;
//     const secondP = isHousePainting ? hpPay?.second : null;
//     const finalP = isHousePainting ? hpPay?.final : dcPay?.final;

//     const fStatus = normStatus(firstP?.status);
//     const sStatus = normStatus(secondP?.status);
//     const fnStatus = normStatus(finalP?.status);

//     const fReq = n(firstP?.requestedAmount);
//     const sReq = n(secondP?.requestedAmount);
//     const fnReq = n(finalP?.requestedAmount);

//     const fRem = n(firstP?.remaining);
//     const sRem = n(secondP?.remaining);
//     const fnRem = n(finalP?.remaining);

//     const wait = (label) => ({
//       amount: 0,
//       label,
//       note: `Wait for payment request for ${label.toLowerCase()}.`,
//     });

//     const showPendingOrPartial = ({ status, req, rem, label }) => {
//       // pending + requestedAmount>0 => show requestedAmount
//       if (status === "pending" && req > 0) {
//         return { amount: req, label, note: "" };
//       }
//       // partial + remaining>0 => show remaining
//       if (status === "partial" && rem > 0) {
//         return { amount: rem, label, note: "" };
//       }
//       // otherwise => wait
//       return wait(label);
//     };

//     // ---------------- HOUSE PAINTING (first -> second -> final) ----------------
//     if (isHousePainting) {
//       // 1) first not paid
//       if (fStatus !== "paid") {
//         return showPendingOrPartial({
//           status: fStatus,
//           req: fReq,
//           rem: fRem,
//           label: "First payment",
//         });
//       }

//       // 2) first paid, second not paid
//       if (sStatus !== "paid") {
//         return showPendingOrPartial({
//           status: sStatus,
//           req: sReq,
//           rem: sRem,
//           label: "Second payment",
//         });
//       }

//       // 3) first+second paid, final not paid
//       if (fnStatus !== "paid") {
//         return showPendingOrPartial({
//           status: fnStatus,
//           req: fnReq,
//           rem: fnRem,
//           label: "Final payment",
//         });
//       }

//       return { amount: 0, label: "All payments completed", note: "" };
//     }

//     // ---------------- DEEP CLEANING (first -> final) ----------------
//     // 1) first not paid
//     if (fStatus !== "paid") {
//       return showPendingOrPartial({
//         status: fStatus,
//         req: fReq,
//         rem: fRem,
//         label: "First payment",
//       });
//     }

//     // 2) first paid, final not paid
//     if (fnStatus !== "paid") {
//       return showPendingOrPartial({
//         status: fnStatus,
//         req: fnReq,
//         rem: fnRem,
//         label: "Final payment",
//       });
//     }

//     return { amount: 0, label: "All payments completed", note: "" };
//   }

//   /**
//    * When finalTotal is edited (frontend) and differs from backend finalTotal:
//    * - House painting:
//    *   - First not paid => 40% of edited FT
//    *   - First paid & second pending => (80% FT - firstRequestedAmount(back-end))
//    *   - First+second paid & final pending => (FT - (firstReq + secondReq))
//    *   - Any "partial" installment => show (FT - paidAmount)
//    *   - If requestedAmount is 0 (request not sent) => show note + (FT - paidAmount)
//    *
//    * - Deep cleaning:
//    *   - First not paid => 20% of edited FT
//    *   - First paid & final pending => (FT - firstRequestedAmount(back-end))
//    *   - Final partial => (FT - paidAmount)
//    *   - If requestedAmount is 0 => show note + (FT - paidAmount)
//    */
//   function computeAYTPAfterFinalTotalEdit({
//     isHousePainting,
//     updatedFinalTotal,
//     paidAmount, // not used for partial math anymore (as per your new rules)
//     hpPay,
//     dcPay,
//   }) {
//     const FT = n(updatedFinalTotal);
//     if (!(FT > 0)) return { amount: 0, label: "", note: "" };

//     const firstP = isHousePainting ? hpPay?.first : dcPay?.first;
//     const secondP = isHousePainting ? hpPay?.second : null;
//     const finalP = isHousePainting ? hpPay?.final : dcPay?.final;

//     const fStatus = normStatus(firstP?.status);
//     const sStatus = normStatus(secondP?.status);
//     const fnStatus = normStatus(finalP?.status);

//     const firstReq = n(firstP?.requestedAmount);
//     const secondReq = n(secondP?.requestedAmount);

//     const firstPaidAmt = n(firstP?.amount);
//     const secondPaidAmt = n(secondP?.amount);
//     const finalPaidAmt = n(finalP?.amount);

//     const wait = (label) => ({
//       amount: 0,
//       label,
//       note: `Wait for payment request for ${label.toLowerCase()}.`,
//     });

//     const clamp0 = (v) => Math.max(0, n(v));

//     // ---------------- HOUSE PAINTING ----------------
//     if (isHousePainting) {
//       // Stage = first (if first not paid)
//       if (fStatus !== "paid") {
//         const base = Math.round(FT * 0.4);

//         if (fStatus === "pending") {
//           return { amount: clamp0(base), label: "First payment", note: "" };
//         }
//         if (fStatus === "partial") {
//           return {
//             amount: clamp0(base - firstPaidAmt),
//             label: "First payment",
//             note: "",
//           };
//         }
//         return wait("First payment");
//       }

//       // Stage = second (first paid, second not paid)
//       if (sStatus !== "paid") {
//         const base80 = Math.round(FT * 0.8);

//         if (sStatus === "pending") {
//           return {
//             amount: clamp0(base80 - firstReq),
//             label: "Second payment",
//             note: "",
//           };
//         }
//         if (sStatus === "partial") {
//           return {
//             amount: clamp0(base80 - (firstReq + secondPaidAmt)),
//             label: "Second payment",
//             note: "",
//           };
//         }
//         return wait("Second payment");
//       }

//       // Stage = final (first+second paid, final not paid)
//       if (fnStatus !== "paid") {
//         if (fnStatus === "pending") {
//           return {
//             amount: clamp0(FT - (firstReq + secondReq)),
//             label: "Final payment",
//             note: "",
//           };
//         }
//         if (fnStatus === "partial") {
//           return {
//             amount: clamp0(FT - (firstReq + secondReq + finalPaidAmt)),
//             label: "Final payment",
//             note: "",
//           };
//         }
//         return wait("Final payment");
//       }

//       return { amount: 0, label: "All payments completed", note: "" };
//     }

//     // ---------------- DEEP CLEANING ----------------
//     // Stage = first (if first not paid)
//     if (fStatus !== "paid") {
//       const base = Math.round(FT * 0.2);

//       if (fStatus === "pending") {
//         return { amount: clamp0(base), label: "First payment", note: "" };
//       }
//       if (fStatus === "partial") {
//         return {
//           amount: clamp0(base - firstPaidAmt),
//           label: "First payment",
//           note: "",
//         };
//       }
//       return wait("First payment");
//     }

//     // Stage = final (first paid, final not paid)
//     if (fnStatus !== "paid") {
//       if (fnStatus === "pending") {
//         return {
//           amount: clamp0(FT - firstReq),
//           label: "Final payment",
//           note: "",
//         };
//       }
//       if (fnStatus === "partial") {
//         return {
//           amount: clamp0(FT - (firstReq + finalPaidAmt)),
//           label: "Final payment",
//           note: "",
//         };
//       }
//       return wait("Final payment");
//     }

//     return { amount: 0, label: "All payments completed", note: "" };
//   }

//   const applyManualSiteVisit = () => {
//     const v = Number(draftSiteVisit || 0);

//     if (!Number.isFinite(v) || v < 0) {
//       alert("Site visit charges must be a valid number");
//       return;
//     }

//     setSiteVisitCharges(v);

//     // ✅ keep UI services row in sync (if house painting service exists)
//     setServices((prev) =>
//       prev.map((s) =>
//         (s.category || "").toLowerCase() === "house painting"
//           ? { ...s, price: String(v) }
//           : s,
//       ),
//     );

//     setEditingSiteVisit(false);
//   };

//   // -------------------------------------------
//   // LOAD ENQUIRY — uses backend installment rules first
//   // -------------------------------------------
//   useEffect(() => {
//     if (!enquiry?.raw) return;

//     try {
//       const {
//         customer,
//         address,
//         selectedSlot,
//         service,
//         bookingDetails,
//         formName: fm,
//       } = enquiry.raw;

//       setCustomerName(customer?.name || "");
//       setCustomerPhone(
//         normalizePhone(enquiry?.contact) || customer?.phone || "",
//       );
//       setFormName(fm || enquiry?.formName || "");

//       setHouseFlatNumber(address?.houseFlatNumber || "");
//       setStreetArea(address?.streetArea || "");
//       setLandMark(address?.landMark || "");
//       setCity(address?.city || "");
//       setLocation(address?.location || null);

//       setSlotDate(selectedSlot?.slotDate || "");
//       setSlotTime(selectedSlot?.slotTime || "");

//       // Load services
//       const loadedServices = (service || []).map((s) => {
//         const raw = s || {};
//         const priceVal = raw.price ?? raw.totalAmount ?? raw.amount ?? "";
//         return {
//           category: raw.category || "Deep Cleaning",
//           subCategory: raw.subCategory || "",
//           serviceName: raw.serviceName || raw.name || "",
//           price: priceVal !== undefined ? String(priceVal) : "",
//           bookingAmount: raw.bookingAmount || "",
//           packageId: raw.packageId || null,
//         };
//       });

//       setServices(loadedServices);
//       setInitialServiceCount(service?.length || 0);

//       // Backend totals
//       const backendOriginal = Number(bookingDetails?.originalTotalAmount || 0);
//       const backendFinal = Number(
//         bookingDetails?.finalTotal ?? bookingDetails?.originalTotalAmount ?? 0,
//       );
//       const backendPaid = Number(bookingDetails?.paidAmount || 0);
//       const backendBooking = Number(bookingDetails?.bookingAmount || 0);

//       setOriginalFinalTotal(backendOriginal);
//       setServerFinalTotal(backendFinal);
//       setCurrentBackendFinal(backendFinal);
//       setDraftFinalTotal(String(backendFinal));
//       setPaidAmount(String(backendPaid));
//       setServerBookingAmount(backendBooking);

//       // House painting info
//       const isHP = (service || []).some(
//         (it) => it.category?.toLowerCase() === "house painting",
//       );
//       const svc = Number(bookingDetails?.siteVisitCharges || 0);
//       setSiteVisitCharges(svc);
//       setDraftSiteVisit(String(svc || 0));

//       const firstP = bookingDetails?.firstPayment || {};
//       const secondP = bookingDetails?.secondPayment || {};
//       const finalP = bookingDetails?.finalPayment || {};

//       // Snapshot payments (for rules)
//       setHpPay({
//         first: {
//           status: firstP?.status,
//           requestedAmount: n(firstP?.requestedAmount),
//           remaining: n(firstP?.remaining),
//           amount: n(firstP?.amount),
//         },
//         second: {
//           status: secondP?.status,
//           requestedAmount: n(secondP?.requestedAmount),
//           remaining: n(secondP?.remaining),
//           amount: n(secondP?.amount),
//         },
//         final: {
//           status: finalP?.status,
//           requestedAmount: n(finalP?.requestedAmount),
//           remaining: n(finalP?.remaining),
//           amount: n(finalP?.amount),
//         },
//       });

//       setDcPay({
//         first: {
//           status: firstP?.status,
//           requestedAmount: n(firstP?.requestedAmount),
//           remaining: n(firstP?.remaining),
//           amount: n(firstP?.amount),
//         },
//         final: {
//           status: finalP?.status,
//           requestedAmount: n(finalP?.requestedAmount),
//           remaining: n(finalP?.remaining),
//           amount: n(finalP?.amount),
//         },
//       });

//       if (isHP) {
//         const fPaid = bookingDetails?.firstPayment?.status === "paid";
//         const sPaid = bookingDetails?.secondPayment?.status === "paid";
//         const fnPaid = bookingDetails?.finalPayment?.status === "paid";

//         setFirstPaid(!!fPaid);
//         setSecondPaid(!!sPaid);
//         setFinalPaid(!!fnPaid);

//         setFirstAmount(Number(bookingDetails?.firstPayment?.amount || 0));
//         setSecondAmount(Number(bookingDetails?.secondPayment?.amount || 0));
//         setFinalAmount(Number(bookingDetails?.finalPayment?.amount || 0));
//       }

//       // Lead mode AYTP on initial load: strictly from backend installment fields
//       if (leadMode) {
//         const calc = computeAYTPFromBackendInstallments({
//           isHousePainting: isHP,
//           finalTotal: backendFinal,
//           paidAmount: backendPaid,
//           hpPay: {
//             first: firstP,
//             second: secondP,
//             final: finalP,
//           },
//           dcPay: {
//             first: firstP,
//             final: finalP,
//           },
//         });

//         setRefundAmount(0);
//         setAmountYetToPay(calc.amount);
//         setAytpStageLabel(calc.label);
//         setAytpNote(calc.note);
//       }
//     } catch (err) {
//       console.error("Load enquiry error:", err);
//     }

//     if (initialLoadRef.current) {
//       initialLoadRef.current = false;
//     }
//   }, [enquiry, leadMode]);

//   // ---------------------------------------
//   // Deep cleaning list fetch
//   // ---------------------------------------
//   useEffect(() => {
//     const fetchData = async () => {
//       try {
//         const res = await fetch(
//           `${BASE_URL}/deeppackage/deep-cleaning-packages`,
//         );
//         const data = await res.json();
//         setDeepList(data?.data || []);
//       } catch (err) {
//         console.error("Error fetching deep packages:", err);
//         setDeepList([]);
//       }
//     };
//     fetchData();
//   }, []);

//   useEffect(() => {
//     try {
//       if (!deepList.length) return;

//       setServices((prev) =>
//         prev.map((s) => {
//           if (norm(s.category) !== "deep cleaning") return s;

//           const pkg =
//             deepList.find((d) => String(d._id) === String(s.packageId)) ||
//             deepList.find(
//               (d) =>
//                 norm(d.name) === norm(s.serviceName) ||
//                 norm(d.serviceName) === norm(s.serviceName),
//             );

//           if (!pkg) return s;

//           return {
//             ...s,
//             subCategory: pkg.category, // ✅ ensure exact API category
//             serviceName: pkg.name, // ✅ ensure exact API name
//             packageId: pkg._id,
//             price: String(pkg.totalAmount ?? s.price ?? ""),
//           };
//         }),
//       );
//     } catch (e) {
//       console.error("Auto-map deep cleaning packages failed:", e);
//     }
//   }, [deepList]);

//   // ---------------------------------------
//   // ADD SERVICE
//   // ---------------------------------------
//   const addService = () => {
//     if (!canEditServices) {
//       alert("Service modification is not allowed for this booking status.");
//       return;
//     }
//     setServices((prev) => [
//       ...prev,
//       {
//         category: "Deep Cleaning",
//         subCategory: "",
//         serviceName: "",
//         price: "",
//         bookingAmount: "",
//       },
//     ]);
//   };

//   // ---------------------------------------
//   // REMOVE SERVICE (no AYTP manual calc here; unified effect handles it)
//   // ---------------------------------------
//   const removeService = (idx) => {
//     if (!canEditServices) {
//       alert("Service modification is not allowed for this booking status.");
//       return;
//     }
//     invalidateSlot();
//     if (services.length === 1) {
//       alert("At least one service must remain in the booking.");
//       return;
//     }

//     const currentServices = [...services];
//     const serviceToRemove = currentServices[idx];
//     const removedPrice = Number(serviceToRemove?.price || 0);

//     const newServices = currentServices.filter((_, i) => i !== idx);
//     const newFinalTotal = Math.max(0, serverFinalTotal - removedPrice);

//     let newBookingAmount = serverBookingAmount;

//     if (!leadMode) {
//       newBookingAmount = Math.round(newFinalTotal * 0.2);
//     }

//     setServices(newServices);
//     setServerFinalTotal(newFinalTotal);

//     if (!leadMode) {
//       setServerBookingAmount(newBookingAmount);
//     }
//   };

//   // ---------------------------------------
//   // ON SERVICE CHANGE (no AYTP manual calc here; unified effect handles it)
//   // ---------------------------------------
//   const onServiceChange = (idx, field, value) => {
//     if (!canEditServices) return;

//     setServices((prev) => {
//       const copy = [...prev];
//       const oldPrice = Number(copy[idx]?.price || 0);

//       copy[idx] = {
//         ...copy[idx],
//         [field]: field === "price" && value === "" ? "" : value,
//       };

//       if (field === "subCategory") {
//         invalidateSlot();
//       }

//       if (field === "price") {
//         const newPrice = Number(value || 0);
//         const priceDifference = newPrice - oldPrice;

//         if (priceDifference !== 0 && !initialLoadRef.current) {
//           setServerFinalTotal((prevTotal) => {
//             const newTotal = Number(prevTotal || 0) + priceDifference;

//             if (!leadMode) {
//               const bookingAmt = Math.round(newTotal * 0.2);
//               setServerBookingAmount(bookingAmt);
//             }

//             return newTotal;
//           });
//         }
//       }

//       return copy;
//     });
//   };

//   // ---------------------------------------
//   // HANDLE SERVICE SELECTION FROM DROPDOWN (no AYTP manual calc here; unified effect handles it)
//   // ---------------------------------------
//   const handleServiceSelection = (idx, selectedServiceName) => {
//     if (!canEditServices) {
//       alert("Package cannot be changed for this booking status.");
//       return;
//     }

//     invalidateSlot();

//     const selectedService = deepList.find(
//       (item) =>
//         item.name === selectedServiceName ||
//         item.serviceName === selectedServiceName,
//     );

//     if (selectedService) {
//       const newPrice = Number(
//         selectedService.totalAmount || selectedService.price || 0,
//       );

//       const currentPrice = Number(services[idx]?.price || 0);
//       const priceDifference = newPrice - currentPrice;

//       setServices((prev) => {
//         const copy = [...prev];
//         copy[idx] = {
//           ...copy[idx],
//           serviceName: selectedServiceName,
//           price: String(newPrice),
//           packageId: selectedService._id,
//         };
//         return copy;
//       });

//       if (priceDifference !== 0 && !initialLoadRef.current) {
//         setServerFinalTotal((prevTotal) => {
//           const newTotal = Number(prevTotal || 0) + priceDifference;

//           if (!leadMode) {
//             const bookingAmt = Math.round(newTotal * 0.2);
//             setServerBookingAmount(bookingAmt);
//           }

//           return newTotal;
//         });
//       }
//     }
//   };

//   // ---------------------------------------
//   // Lead mode AYTP recalculation (installment-aware)
//   // ---------------------------------------
//   useEffect(() => {
//     if (!leadMode || initialLoadRef.current) return;
//     if (!enquiry?.raw) return;

//     const isHP = services.some(
//       (s) => (s.category || "").toLowerCase() === "house painting",
//     );

//     const finalTotalVal = Number(serverFinalTotal || 0);

//     if (!(finalTotalVal > 0)) {
//       setAmountYetToPay(0);
//       setRefundAmount(0);
//       setAytpStageLabel("");
//       setAytpNote("");
//       return;
//     }

//     const paidVal = n(paidAmount);
//     const backendFinalVal = n(currentBackendFinal);

//     let result = { amount: 0, label: "", note: "" };

//     if (finalTotalVal === backendFinalVal) {
//       result = computeAYTPFromBackendInstallments({
//         isHousePainting: isHP,
//         finalTotal: finalTotalVal,
//         paidAmount: paidVal,
//         hpPay,
//         dcPay,
//       });
//     } else {
//       result = computeAYTPAfterFinalTotalEdit({
//         isHousePainting: isHP,
//         updatedFinalTotal: finalTotalVal,
//         paidAmount: paidVal,
//         hpPay,
//         dcPay,
//       });
//     }

//     setRefundAmount(0);
//     setAmountYetToPay(Number(result.amount || 0));
//     setAytpStageLabel(result.label || "");
//     setAytpNote(result.note || "");
//   }, [
//     leadMode,
//     services,
//     serverFinalTotal,
//     paidAmount,
//     currentBackendFinal,
//     hpPay,
//     dcPay,
//     enquiry,
//   ]);

//   // ---------------------------------------
//   // Manual Final Total edit apply
//   // ---------------------------------------
//   const applyManualFinalTotal = () => {
//     const manualValue = Number(draftFinalTotal || 0);

//     if (!Number.isFinite(manualValue) || manualValue < 0) {
//       alert("Final total must be a positive number");
//       return;
//     }

//     setServerFinalTotal(manualValue);

//     if (!leadMode) {
//       const bookingAmt = Math.round(manualValue * 0.2);
//       setServerBookingAmount(bookingAmt);
//     }

//     // LeadMode: ONLY if edited != backend -> apply your formulas,
//     // else show backend installment logic
//     if (leadMode) {
//       const isHP = services.some(
//         (s) => (s.category || "").toLowerCase() === "house painting",
//       );

//       const backendFT = n(currentBackendFinal);
//       const editedFT = manualValue;

//       if (editedFT === backendFT) {
//         const calc = computeAYTPFromBackendInstallments({
//           isHousePainting: isHP,
//           finalTotal: backendFT,
//           paidAmount: Number(paidAmount || 0),
//           hpPay,
//           dcPay,
//         });

//         setAmountYetToPay(calc.amount);
//         setRefundAmount(0);
//         setAytpStageLabel(calc.label);
//         setAytpNote(calc.note);
//       } else {
//         const calc = computeAYTPAfterFinalTotalEdit({
//           isHousePainting: isHP,
//           updatedFinalTotal: editedFT,
//           paidAmount: Number(paidAmount || 0),
//           hpPay,
//           dcPay,
//         });

//         setAmountYetToPay(calc.amount);
//         setRefundAmount(0);
//         setAytpStageLabel(calc.label);
//         setAytpNote(calc.note);
//       }
//     }

//     setEditingFinal(false);
//   };

//   const handleAddressSelect = (addressObj) => {
//     if (!addressObj) return;

//     invalidateSlot();

//     setHouseFlatNumber(addressObj.houseFlatNumber || "");

//     setStreetArea(
//       addressObj.streetArea ||
//         addressObj.formattedAddress ||
//         addressObj.addr ||
//         "",
//     );

//     setLandMark(addressObj.landMark || addressObj.landmark || "");

//     setCity(addressObj.city || city || "");

//     const lat = addressObj.latLng?.lat ?? addressObj.lat;
//     const lng = addressObj.latLng?.lng ?? addressObj.lng;

//     if (lat != null && lng != null) {
//       setLocation({
//         type: "Point",
//         coordinates: [lng, lat],
//       });
//     }
//   };

//   const handleSlotSelect = ({ slotDate: sd, slotTime: st }) => {
//     if (sd) setSlotDate(sd);
//     if (st) setSlotTime(st);
//   };

//   // ---------------------------------------
//   // Local UI flags for address/time modals
//   // ---------------------------------------
//   const [showAddressModal, setShowAddressModal] = useState(false);
//   const [showTimeModal, setShowTimeModal] = useState(false);

//   const canShowFinalTotalEdit =
//     Number(serverFinalTotal) > 0 && Number(serverFinalTotal) != paidAmount; // because your rule is leadMode based

//   const PaymentSummarySection = () => {
//     const totalChange = serverFinalTotal - originalFinalTotal;

//     const isDeepCleaning = services.some(
//       (s) => s.category?.toLowerCase() === "deep cleaning",
//     );

//     // Check if the first payment status is paid and matches the requested amount
//     const isFirstPaymentComplete =
//       enquiry?.raw?.bookingDetails?.firstPayment?.status === "paid" &&
//       enquiry?.raw?.bookingDetails?.firstPayment?.amount ===
//         enquiry?.raw?.bookingDetails?.firstPayment?.requestedAmount;

//     console.log("Enq", enquiry);
//     console.log("isFirstPaymentComplete", enquiry?.raw, isFirstPaymentComplete);

//     return (
//       <div
//         className="mt-3 p-3"
//         style={{
//           background: "#f8f9fa",
//           borderRadius: 8,
//           border: "1px solid #e3e3e3",
//         }}
//       >
//         <h6 style={{ marginBottom: 10 }}>Payment Summary</h6>

//         {/* HOUSE PAINTING ENQUIRY */}
//         {isHousePaintingService && !leadMode && (
//           <div
//             className="d-flex justify-content-between mb-2"
//             style={{ alignItems: "center" }}
//           >
//             <span>Site Visit Charges:</span>

//             {editingSiteVisit ? (
//               <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//                 <Form.Control
//                   type="number"
//                   size="sm"
//                   value={draftSiteVisit}
//                   onChange={(e) => setDraftSiteVisit(e.target.value)}
//                   style={{ width: 120 }}
//                 />
//                 <FaCheck
//                   style={{ cursor: "pointer", color: "green" }}
//                   onClick={applyManualSiteVisit}
//                 />
//                 <ImCancelCircle
//                   style={{ cursor: "pointer", color: "red" }}
//                   onClick={() => {
//                     setDraftSiteVisit(String(siteVisitCharges || 0));
//                     setEditingSiteVisit(false);
//                   }}
//                 />
//               </div>
//             ) : (
//               <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//                 <strong>₹{siteVisitCharges}</strong>
//                 {canEditServices && (
//                   <FaEdit
//                     style={{ cursor: "pointer", color: "#7F6663" }}
//                     onClick={() => {
//                       setDraftSiteVisit(String(siteVisitCharges || 0));
//                       setEditingSiteVisit(true);
//                     }}
//                   />
//                 )}
//               </div>
//             )}
//           </div>
//         )}

//         {/* DEEP CLEANING ENQUIRY */}
//         {isDeepCleaning && !isHousePaintingService && !leadMode && (
//           <>
//             <div className="d-flex justify-content-between mb-1">
//               <span>Original Total Amount:</span>
//               <strong>₹{originalFinalTotal}</strong>
//             </div>

//             {totalChange !== 0 && (
//               <div className="d-flex justify-content-between mb-2">
//                 <span>Total Change:</span>
//                 <strong style={{ color: totalChange < 0 ? "red" : "green" }}>
//                   {totalChange < 0 ? "-" : "+"}₹{Math.abs(totalChange)}
//                 </strong>
//               </div>
//             )}

//             <div
//               className="d-flex justify-content-between mb-2"
//               style={{ alignItems: "center" }}
//             >
//               <span>{totalChange ? "New Total Amount:" : "Total Amount:"}</span>

//               <div>
//                 {editingFinal ? (
//                   <div
//                     style={{ display: "flex", alignItems: "center", gap: 8 }}
//                   >
//                     <Form.Control
//                       type="number"
//                       size="sm"
//                       value={draftFinalTotal}
//                       onChange={(e) => setDraftFinalTotal(e.target.value)}
//                       style={{ width: 120 }}
//                     />
//                     <FaCheck
//                       style={{ cursor: "pointer", color: "green" }}
//                       onClick={applyManualFinalTotal}
//                     />
//                     <ImCancelCircle
//                       style={{ cursor: "pointer", color: "red" }}
//                       onClick={() => {
//                         setDraftFinalTotal(String(serverFinalTotal));
//                         setEditingFinal(false);
//                       }}
//                     />
//                   </div>
//                 ) : (
//                   <div
//                     style={{ display: "flex", alignItems: "center", gap: 8 }}
//                   >
//                     <strong style={{ color: "#007a0a" }}>
//                       ₹{serverFinalTotal}
//                     </strong>

//                     {canShowFinalTotalEdit && (
//                       <FaEdit
//                         style={{ cursor: "pointer", color: "#7F6663" }}
//                         onClick={() => {
//                           setDraftFinalTotal(String(serverFinalTotal));
//                           setEditingFinal(true);
//                         }}
//                       />
//                     )}
//                   </div>
//                 )}
//               </div>
//             </div>

//             <div className="d-flex justify-content-between mb-2">
//               <span>Booking Amount (20% of Final Total):</span>
//               <strong>₹{serverBookingAmount}</strong>
//             </div>
//           </>
//         )}

//         {/* LEAD MODE */}
//         {leadMode &&
//           (isFirstPaymentComplete ? (
//             <>
//               <div className="d-flex justify-content-between mb-1">
//                 <span>Original Total Amount:</span>
//                 <strong>₹{originalFinalTotal}</strong>
//               </div>

//               {totalChange !== 0 && (
//                 <div className="d-flex justify-content-between mb-2">
//                   <span>Total Change:</span>
//                   <strong style={{ color: totalChange < 0 ? "red" : "green" }}>
//                     {totalChange < 0 ? "-" : "+"}₹{Math.abs(totalChange)}
//                   </strong>
//                 </div>
//               )}

//               <div
//                 className="d-flex justify-content-between mb-2"
//                 style={{ alignItems: "center" }}
//               >
//                 <span>
//                   {totalChange ? "New Total Amount:" : "Total Amount:"}
//                 </span>

//                 {editingFinal ? (
//                   <div
//                     style={{ display: "flex", alignItems: "center", gap: 8 }}
//                   >
//                     <Form.Control
//                       type="number"
//                       size="sm"
//                       value={draftFinalTotal}
//                       onChange={(e) => setDraftFinalTotal(e.target.value)}
//                       style={{ width: 120 }}
//                     />
//                     <FaCheck
//                       style={{ cursor: "pointer", color: "green" }}
//                       onClick={applyManualFinalTotal}
//                     />
//                     <ImCancelCircle
//                       style={{ cursor: "pointer", color: "red" }}
//                       onClick={() => {
//                         setDraftFinalTotal(String(serverFinalTotal));
//                         setEditingFinal(false);
//                       }}
//                     />
//                   </div>
//                 ) : (
//                   <div
//                     style={{ display: "flex", alignItems: "center", gap: 8 }}
//                   >
//                     <strong style={{ color: "#007a0a" }}>
//                       ₹{serverFinalTotal}
//                     </strong>
//                     {canShowFinalTotalEdit && (
//                       <FaEdit
//                         style={{ cursor: "pointer", color: "#7F6663" }}
//                         onClick={() => {
//                           setDraftFinalTotal(String(serverFinalTotal));
//                           setEditingFinal(true);
//                         }}
//                       />
//                     )}
//                   </div>
//                 )}
//               </div>

//               <div className="d-flex justify-content-between mb-2">
//                 <span>Amount Paid:</span>
//                 <strong>₹{paidAmount}</strong>
//               </div>

//               {aytpNote ? (
//                 <div
//                   className="mb-2"
//                   style={{ color: "#b26b00", fontSize: 12 }}
//                 >
//                   {aytpNote}
//                 </div>
//               ) : null}

//               {refundAmount > 0 ? (
//                 <div className="d-flex justify-content-between mt-2">
//                   <span style={{ color: "red" }}>Refund Amount:</span>
//                   <strong style={{ color: "red" }}>₹{refundAmount}</strong>
//                 </div>
//               ) : (
//                 <div className="d-flex justify-content-between mt-2">
//                   <div>
//                     <span>Amount Yet To Pay:</span>
//                     <br />
//                     {aytpNote == "" && <small>{aytpStageLabel}</small>}
//                   </div>
//                   <strong>₹{amountYetToPay}</strong>
//                 </div>
//               )}
//             </>
//           ) : isHousePaintingService && siteVisitCharges > 0 ? (
//             <div className="d-flex justify-content-between mb-1">
//               <span>Site Visit Charge:</span>
//               <strong>₹{siteVisitCharges}</strong>
//             </div>
//           ) : null)}
//       </div>
//     );
//   };

//   // -------------------------------------------------------
//   // HANDLE SAVE
//   // -------------------------------------------------------
//   const handleSave = async () => {
//     if (!enquiry?.bookingId) return;

//     if (!customerName.trim()) return alert("Customer name is required");
//     if (!customerPhone.trim() || customerPhone.length !== 10)
//       return alert("Valid phone number is required");

//     if (!houseFlatNumber.trim()) return alert("House/Flat number is required");
//     if (!streetArea.trim()) return alert("Street/Area is required");
//     if (!city.trim()) return alert("City is required");
//     if (!location?.coordinates)
//       return alert("Location coordinates are required");

//     if (!slotDate.trim()) return alert("Slot date is required");
//     if (!slotTime.trim()) return alert("Slot time is required");

//     if (services.length === 0)
//       return alert("At least one service must be added.");

//     for (let i = 0; i < services.length; i++) {
//       const s = services[i];
//       if (!s.category?.trim())
//         return alert(`Service ${i + 1}: Category is required`);
//       if (s.category.toLowerCase() !== "house painting") {
//         if (!s.subCategory?.trim())
//           return alert(`Service ${i + 1}: Subcategory is required`);
//         if (!s.serviceName?.trim())
//           return alert(`Service ${i + 1}: Service Name is required`);
//       }
//       if (s.category.toLowerCase() === "deep cleaning") {
//         if (!s.price || Number(s.price) <= 0)
//           return alert(
//             `Service ${i + 1}: Valid price required for Deep Cleaning`,
//           );
//       }
//     }

//     setSaving(true);

//     try {
//       const addressPayload = {
//         houseFlatNumber,
//         streetArea,
//         landMark,
//         city,
//         location: {
//           type: "Point",
//           coordinates: location.coordinates,
//         },
//       };

//       const slotPayload = {
//         slotDate,
//         slotTime,
//       };

//       const normalizedServices = services.map((s) => {
//         const deepPkg = deepList.find(
//           (d) =>
//             d._id === s.packageId ||
//             d.name === s.serviceName ||
//             d.serviceName === s.serviceName,
//         );

//         return {
//           category: s.category,
//           subCategory: s.subCategory,
//           serviceName: s.serviceName,

//           price: Number(s.price || 0),
//           quantity: s.quantity ?? 1,
//           coinDeduction: deepPkg?.coinsForVendor ?? 0,

//           teamMembersRequired:
//             s.teamMembersRequired ?? deepPkg?.teamMembers ?? 0,

//           duration: s.duration ?? deepPkg?.durationMinutes ?? 0,

//           bookingAmount: s.bookingAmount ?? deepPkg?.bookingAmount ?? 0,

//           packageId: s.packageId ?? deepPkg?._id ?? null,
//         };
//       });

//       normalizedServices.forEach((s, idx) => {
//         if (
//           (s.category || "").toLowerCase() === "deep cleaning" &&
//           !s.packageId
//         ) {
//           throw new Error(`Service ${idx + 1} is missing package mapping`);
//         }
//       });

//       const adjustmentAmount = Math.abs(serverFinalTotal - currentBackendFinal);
//       const scopeType =
//         serverFinalTotal > currentBackendFinal ? "Added" : "Reduced";
//       const approvedBy = scopeType === "Added" ? "customer" : "admin";
//       const currentTime = new Date().toISOString();

//       let priceChange = null;
//       if (adjustmentAmount > 0) {
//         priceChange = {
//           adjustmentAmount,
//           proposedTotal: serverFinalTotal,
//           reason: "",
//           scopeType,
//           status: "approved",
//           requestedBy: "admin",
//           requestedAt: currentTime,
//           approvedBy: approvedBy,
//           approvedAt: currentTime,
//         };
//       }

//       let bookingDetailsPayload = {
//         finalTotal: serverFinalTotal,
//         bookingAmount: serverBookingAmount,
//         paidAmount: Number(paidAmount),
//         ...(priceChange && { priceChange }),
//       };

//       // ✅ always send for house painting (both enquiry + lead)
//       if (isHousePaintingService) {
//         bookingDetailsPayload.siteVisitCharges = Number(siteVisitCharges || 0);
//       }

//       const finalPayload = {
//         customer: {
//           name: customerName,
//           phone: customerPhone,
//           customerId: enquiry?.raw?.customer?.customerId,
//         },
//         service: normalizedServices,
//         bookingDetails: bookingDetailsPayload,
//         address: addressPayload,
//         selectedSlot: slotPayload,
//         formName,
//       };

//       console.log("final payload", finalPayload);

//       const endpoint = leadMode
//         ? `${BASE_URL}/bookings/update-user-booking/${enquiry.bookingId}`
//         : `${BASE_URL}/bookings/update-user-enquiry/${enquiry.bookingId}`;

//       const res = await fetch(endpoint, {
//         method: "PUT",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify(finalPayload),
//       });

//       const data = await res.json();
//       if (!res.ok) throw new Error(data?.message || "Update failed.");

//       onUpdated?.(data.booking);
//       onClose();
//     } catch (err) {
//       alert(err.message || "Error updating enquiry.");
//     } finally {
//       setSaving(false);
//     }
//   };

//   // -------------------------------------------------------
//   // MAIN JSX RENDER
//   // -------------------------------------------------------
//   return (
//     <>
//       <Modal
//         show={show}
//         onHide={onClose}
//         size="lg"
//         centered
//         enforceFocus={false}
//       >
//         <Modal.Header closeButton>
//           <Modal.Title style={{ fontSize: 16 }}>
//             {title || "Edit Enquiry"}
//           </Modal.Title>
//         </Modal.Header>

//         <Modal.Body style={{ fontSize: 13 }}>
//           {/* CUSTOMER */}
//           <h6 className="mb-2">Customer *</h6>
//           <Row className="g-2 mb-3">
//             <Col md={6}>
//               <Form.Label>Name</Form.Label>
//               <Form.Control value={customerName} readOnly size="sm" />
//             </Col>

//             <Col md={6}>
//               <Form.Label>Phone *</Form.Label>
//               <InputGroup size="sm">
//                 <InputGroup.Text>+91</InputGroup.Text>
//                 <Form.Control value={customerPhone} readOnly />
//               </InputGroup>
//             </Col>
//           </Row>

//           {/* ADDRESS SECTION */}
//           {isPendingBooking && (
//             <div className="d-flex justify-content-between mb-2">
//               <h6 className="mb-0">Address *</h6>
//               <Button
//                 variant="outline-secondary"
//                 size="sm"
//                 onClick={() => setShowAddressModal(true)}
//               >
//                 Change Address
//               </Button>
//             </div>
//           )}

//           <Row className="g-2 mb-3">
//             <Col md={4}>
//               <Form.Label>House / Flat No.</Form.Label>
//               <Form.Control value={houseFlatNumber} readOnly size="sm" />
//             </Col>
//             <Col md={4}>
//               <Form.Label>Street / Area</Form.Label>
//               <Form.Control value={streetArea} readOnly size="sm" />
//             </Col>
//             <Col md={4}>
//               <Form.Label>Landmark</Form.Label>
//               <Form.Control value={landMark} readOnly size="sm" />
//             </Col>
//           </Row>

//           <Row className="g-2 mb-3">
//             <Col md={4}>
//               <Form.Label>City</Form.Label>
//               <Form.Control value={city} readOnly size="sm" />
//             </Col>
//           </Row>

//           {/* SLOT */}
//           {isPendingBooking && (
//             <div className="d-flex justify-content-between mb-2">
//               <h6 className="mb-0">Preferred Slot</h6>
//               <Button
//                 variant="outline-secondary"
//                 size="sm"
//                 onClick={() => {
//                   if (
//                     hasExistingDeepCleaningServiceFromBackend &&
//                     !hasServiceBeenModified
//                   ) {
//                     setShowTimeModal(true);
//                     return;
//                   }

//                   if (hasUnselectedDeepCleaningService) {
//                     alert(
//                       "Please select a deep cleaning service before choosing a slot.",
//                     );
//                     return;
//                   }

//                   if (
//                     hasDeepCleaningService &&
//                     deepCleaningPackageIds.length === 0
//                   ) {
//                     alert("Selected service is not linked to a valid package.");
//                     return;
//                   }

//                   setShowTimeModal(true);
//                 }}
//               >
//                 Change Date & Slot
//               </Button>
//             </div>
//           )}

//           <Row className="g-2 mb-3">
//             <Col md={6}>
//               <Form.Label>Date</Form.Label>
//               <Form.Control value={slotDate} readOnly size="sm" />
//             </Col>
//             <Col md={6}>
//               <Form.Label>Time</Form.Label>
//               <Form.Control value={slotTime} readOnly size="sm" />
//             </Col>
//           </Row>

//           {/* SERVICES */}
//           <div className="d-flex justify-content-between mb-2">
//             <h6 className="mb-0">Services</h6>
//             {!isHousePaintingService && (
//               <Button
//                 variant="outline-secondary"
//                 size="sm"
//                 onClick={addService}
//                 disabled={!canEditServices}
//               >
//                 + Add Service
//               </Button>
//             )}
//           </div>

//           {services.map((s, idx) => {
//             const isDC = s.category?.toLowerCase() === "deep cleaning";
//             const isHP = s.category?.toLowerCase() === "house painting";

//             const filteredNames = deepList
//               .filter((item) => norm(item.category) === norm(s.subCategory))
//               .map((item) => ({
//                 label: item.name,
//                 value: item.name,
//                 price: item.totalAmount,
//                 bookingAmount: item.bookingAmount,
//               }));

//             const categoryOptions = [
//               ...new Map(
//                 deepList.map((i) => [norm(i.category), i.category]), // key normalized, value original
//               ).values(),
//             ];

//             return (
//               <Row key={idx} className="g-2 mb-3 align-items-end">
//                 <Col md={isHP ? 4 : 3}>
//                   <Form.Label className="mb-1">Category *</Form.Label>
//                   <Form.Control value={s.category} disabled size="sm" />
//                 </Col>

//                 {!isHP && (
//                   <Col md={3}>
//                     <Form.Label className="mb-1">Subcategory</Form.Label>
//                     <Form.Select
//                       size="sm"
//                       value={s.subCategory}
//                       disabled={!canEditServices}
//                       onChange={(e) =>
//                         onServiceChange(idx, "subCategory", e.target.value)
//                       }
//                     >
//                       <option value="">Select Category *</option>
//                       {categoryOptions.map((cat) => (
//                         <option key={cat} value={cat}>
//                           {cat}
//                         </option>
//                       ))}
//                     </Form.Select>
//                   </Col>
//                 )}

//                 {!isHP && (
//                   <Col md={3}>
//                     <Form.Label className="mb-1">Service Name *</Form.Label>
//                     <Form.Select
//                       size="sm"
//                       value={s.serviceName}
//                       disabled={!canEditServices}
//                       onChange={(e) => {
//                         handleServiceSelection(idx, e.target.value);
//                       }}
//                     >
//                       <option value="">Select Service *</option>
//                       {filteredNames.map((i) => (
//                         <option key={i.value} value={i.value}>
//                           {i.label}
//                         </option>
//                       ))}
//                     </Form.Select>
//                   </Col>
//                 )}

//                 <Col md={isHP ? 4 : 2}>
//                   <Form.Label className="mb-1">
//                     {isDC ? "Price (₹)" : "Site Visit (₹)"}
//                   </Form.Label>
//                   <Form.Control
//                     size="sm"
//                     type="number"
//                     value={s.price}
//                     onChange={(e) =>
//                       onServiceChange(idx, "price", e.target.value)
//                     }
//                     disabled={true}
//                   />
//                 </Col>

//                 {!isHP && (
//                   <Col md={1} className="text-end">
//                     <Button
//                       variant="outline-danger"
//                       size="sm"
//                       onClick={() => removeService(idx)}
//                       disabled={!canEditServices}
//                     >
//                       ×
//                     </Button>
//                   </Col>
//                 )}
//               </Row>
//             );
//           })}

//           <Row className="mt-3">
//             <Col md={3}>
//               <Form.Label>Form Name *</Form.Label>
//               <Form.Control value={formName} size="sm" disabled />
//             </Col>
//           </Row>
//         </Modal.Body>

//         {/* PAYMENT SUMMARY */}
//         {PaymentSummarySection()}

//         <Modal.Footer>
//           <Button variant="secondary" onClick={onClose} disabled={saving}>
//             Cancel
//           </Button>
//           <Button variant="danger" onClick={handleSave} disabled={saving}>
//             {saving ? "Saving..." : "Save Changes"}
//           </Button>
//         </Modal.Footer>
//       </Modal>

//       {/* ADDRESS MODAL */}
//       {showAddressModal && (
//         <AddressPickerModal
//           initialAddress={streetArea}
//           initialHouseFlatNumber={houseFlatNumber || ""}
//           initialLandmark={landMark || ""}
//           initialCity={city || ""}
//           initialLatLng={
//             location
//               ? { lat: location.coordinates[1], lng: location.coordinates[0] }
//               : undefined
//           }
//           onClose={() => setShowAddressModal(false)}
//           onSelect={handleAddressSelect}
//           bookingId={enquiry?.bookingId}
//         />
//       )}

//       {/* TIME MODAL */}
//       {showTimeModal && (
//         <TimePickerModal
//           onClose={() => setShowTimeModal(false)}
//           onSelect={handleSlotSelect}
//           serviceType={
//             hasDeepCleaningService ? "deep_cleaning" : "house_painting"
//           }
//           packageId={hasDeepCleaningService ? deepCleaningPackageIds : []}
//           coordinates={{
//             lat: location?.coordinates?.[1],
//             lng: location?.coordinates?.[0],
//           }}
//         />
//       )}
//     </>
//   );
// };

// export default EditEnquiryModal;
