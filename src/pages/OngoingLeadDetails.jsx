import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import vendorImg from "../assets/vendor3.png";
import {
  FaPhone,
  FaMapMarkerAlt,
  FaCopy,
  FaArrowLeft,
  FaEye,
  FaFileInvoiceDollar,
} from "react-icons/fa";
import { Button } from "react-bootstrap";
import { BASE_URL } from "../utils/config";
import { resolveServiceCity } from "../utils/serviceCity";
import EditLeadModal from "./EditLeadModal";
import RescheduleTimePickerModal from "./RescheduleTimePickerModal";
import AmountChangeCard from "./AmountChangeCard";

// Lead-status colour standard (Money & Performance Dashboard spec, p.6).
// Grey #6c757d · Blue #0d6efd · Green #28a745 · Yellow #ffc107 ·
// Orange #fd7e14 · Red #dc3545
const getStatusColor = (status) => {
  if (!status) return "#6c757d";
  const s = String(status).toLowerCase();

  // Grey
  if (s === "confirmed") return "#6c757d";
  if (s === "project completed") return "#6c757d";
  if (s === "pending") return "#6c757d";

  // Blue
  if (s === "survey completed") return "#0d6efd";

  // Green
  if (s === "job completed") return "#28a745";
  if (s === "hired") return "#28a745";

  // Yellow
  if (s === "negotiation") return "#ffc107";

  // Orange
  if (s === "job ongoing") return "#fd7e14";
  if (s === "survey ongoing") return "#fd7e14";
  if (s === "project ongoing") return "#fd7e14";
  if (s === "waiting for final payment") return "#fd7e14";
  if (s === "pending hiring") return "#fd7e14";

  // Red
  if (s === "customer cancelled") return "#dc3545";
  if (s === "cancelled") return "#dc3545";
  if (s === "customer unreachable") return "#dc3545";
  if (s === "admin cancelled") return "#dc3545";
  if (s === "cancelled rescheduled") return "#dc3545";

  // Not in spec — kept from existing behaviour
  if (s === "rescheduled") return "#6f42c1";
  if (s === "set remainder") return "#20c997";

  return "#6c757d";
};

const RESCHEDULE_ALLOWED_STATUSES = ["pending", "confirmed", "rescheduled"];

// Format a date/time as "dd/mm/yyyy hh:mm AM/PM" in IST. The "Vendor Received"
// timestamps were rendered in the viewer's local timezone (no timeZone passed
// to toLocaleString), so they showed the wrong time on any non-IST machine.
// Forcing Asia/Kolkata makes them correct for everyone. Returns "" for
// missing/invalid input so callers can hide the line.
const fmtIST = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d
    .toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    })
    .replace(",", "")
    .replace(/\b(am|pm)\b/g, (m) => m.toUpperCase());
};

const OngoingLeadDetails = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true); // ✅ fixed
  const [error, setError] = useState(null);

  const [vendors, setVendors] = useState([]);
  const [vendorsLoading, setVendorsLoading] = useState(false);
  const [vendorsError, setVendorsError] = useState(null);

  const [selectedVendor, setSelectedVendor] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCancelPopup, setShowCancelPopup] = useState(false);

  const [cashPaymentPopup, setCashPaymentPopup] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [cashPayment, setCashPayment] = useState("");

  // #5 — standalone Refund (refund-only, does NOT cancel the lead)
  const [showRefundPopup, setShowRefundPopup] = useState(false);
  const [refundInput, setRefundInput] = useState("");
  const [refunding, setRefunding] = useState(false);
  // #16 — styled Cancel Hiring confirm popup (replaces window.confirm)
  const [showCancelHiringPopup, setShowCancelHiringPopup] = useState(false);
  const [cancellingHiring, setCancellingHiring] = useState(false);
  // #5 — styled result popup for cancel/refund/hiring outcomes (no ugly alerts)
  const [resultPopup, setResultPopup] = useState(null); // { title, message, ok }
  const showResult = (title, message, ok = true) =>
    setResultPopup({ title, message, ok });

  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [changingVendor, setChangingVendor] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState({
    totalAmount: 0,
    amountPaid: 0,
    amountYetToPay: 0,
    paymentId: "",
  });

  const [siteVisitPaid, setSiteVisitPaid] = useState(false);
  const [firstPaymentPaid, setFirstPaymentPaid] = useState(false);

  const [assignedVendorDetails, setAssignedVendorDetails] = useState(null);
  const [vendorTeamCount, setVendorTeamCount] = useState(0);

  // ✅ NEW additions
  const [quotes, setQuotes] = useState([]);
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [quotesError, setQuotesError] = useState(null);

  const [measurements, setMeasurements] = useState([]);
  const [measurementsLoading, setMeasurementsLoading] = useState(false);
  const [measurementsError, setMeasurementsError] = useState(null);

  // ✅ Notified vendors (new-lead mode): list of vendors invited for this lead
  // + dropdown of all vendors of the booking's city to manually notify more.
  const [notifiedVendors, setNotifiedVendors] = useState([]);
  const [notifiedLoading, setNotifiedLoading] = useState(false);
  const [notifiedError, setNotifiedError] = useState(null);

  const [cityVendors, setCityVendors] = useState([]);
  const [cityVendorsLoading, setCityVendorsLoading] = useState(false);
  const [cityVendorsError, setCityVendorsError] = useState(null);
  // Pincode-matched eligible vendors for this booking. Different from
  // cityVendors above — cityVendors is the full city pool (for the
  // "Notify another vendor" dropdown override) while nearbyVendors is
  // the pincode-gated set the auto-fanout would have notified. We show
  // this as a fallback under "Vendor Notified" when the lead has no
  // invitedVendors yet (e.g. unpaid enquiry, fanout still pending,
  // missed onboarding window), so admins always see who SHOULD have
  // got the lead based on pincode alone.
  const [nearbyVendors, setNearbyVendors] = useState([]);

  const [selectedCityVendor, setSelectedCityVendor] = useState("");
  const [notifying, setNotifying] = useState(false);

  // -----------------------------
  // Helpers
  // -----------------------------
  const asNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  const getPaymentStatus = (payment) => {
    return payment?.status?.toLowerCase() || "pending";
  };

  const formatIST = (isoLike) => {
    try {
      if (!isoLike) return { d: "N/A", t: "N/A" };
      const d = new Date(isoLike);
      if (isNaN(d.getTime())) return { d: "N/A", t: "N/A" };
      return {
        d: d.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          timeZone: "Asia/Kolkata",
        }),
        t: d.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
          timeZone: "Asia/Kolkata",
        }),
      };
    } catch (err) {
      console.error("formatIST error:", err);
      return { d: "N/A", t: "N/A" };
    }
  };

  const normStatus = (s) =>
    String(s || "")
      .toLowerCase()
      .trim();

  const getRemaining = (p) => asNum(p?.remaining ?? p?.remaning ?? 0);
  const getRequested = (p) => asNum(p?.requestedAmount ?? 0);

  // -----------------------------
  // ✅ FIXED installment calculator (from your old working code)
  // -----------------------------
  const computeInstallmentCashDue = (booking) => {
    try {
      const d = booking?.bookingDetails || {};
      const serviceType = booking?.serviceType;

      const first = d.firstPayment || {};
      const second = d.secondPayment || {};
      const finalP = d.finalPayment || {};

      const sequence =
        serviceType === "deep_cleaning"
          ? [
              { key: "firstPayment", label: "First Payment", obj: first },
              { key: "finalPayment", label: "Final Payment", obj: finalP },
            ]
          : [
              { key: "firstPayment", label: "First Payment", obj: first },
              { key: "secondPayment", label: "Second Payment", obj: second },
              { key: "finalPayment", label: "Final Payment", obj: finalP },
            ];

      for (const item of sequence) {
        const status = normStatus(item.obj?.status);
        const requested = getRequested(item.obj);
        const remaining = getRemaining(item.obj);

        if (status === "paid") continue;

        if (status === "pending") {
          // ✅ FINAL PAYMENT PREPAYMENT CASE
          if (
            item.key === "finalPayment" &&
            requested === 0 &&
            asNum(d.amountYetToPay) > 0
          ) {
            return {
              installmentKey: item.key,
              installmentLabel: item.label,
              requestedAmount: asNum(d.amountYetToPay),
              amountYetToPay: asNum(d.amountYetToPay),
              canPay: true,
              message: "",
            };
          }

          if (requested > 0) {
            return {
              installmentKey: item.key,
              installmentLabel: item.label,
              requestedAmount: requested,
              amountYetToPay: requested,
              canPay: true,
              message: "",
            };
          }

          return {
            installmentKey: item.key,
            installmentLabel: item.label,
            requestedAmount: 0,
            amountYetToPay: 0,
            canPay: false,
            message: `Wait for payment request for ${item.label}`,
          };
        }

        if (status === "partial") {
          if (remaining > 0) {
            return {
              installmentKey: item.key,
              installmentLabel: item.label,
              requestedAmount: requested,
              amountYetToPay: remaining,
              canPay: true,
              message: "",
            };
          }
          return {
            installmentKey: item.key,
            installmentLabel: item.label,
            requestedAmount: requested,
            amountYetToPay: 0,
            canPay: false,
            message: `Wait for payment request for ${item.label}`,
          };
        }

        if (requested > 0) {
          return {
            installmentKey: item.key,
            installmentLabel: item.label,
            requestedAmount: requested,
            amountYetToPay: requested,
            canPay: true,
            message: "",
          };
        }

        return {
          installmentKey: item.key,
          installmentLabel: item.label,
          requestedAmount: 0,
          amountYetToPay: 0,
          canPay: false,
          message: `Wait for payment request for ${item.label}`,
        };
      }

      return {
        installmentKey: "",
        installmentLabel: "Payment",
        requestedAmount: 0,
        amountYetToPay: 0,
        canPay: false,
        message: "All installments are already paid.",
      };
    } catch (err) {
      console.error("computeInstallmentCashDue error:", err);
      return {
        installmentKey: "",
        installmentLabel: "Payment",
        requestedAmount: 0,
        amountYetToPay: 0,
        canPay: false,
        message: "Unable to compute installment due.",
      };
    }
  };

  // -----------------------------
  // Derived states
  // -----------------------------
  const maxRequiredTeamMembers = useMemo(() => {
    try {
      return Array.isArray(booking?.service)
        ? Math.max(
            ...booking.service.map((s) => Number(s.teamMembersRequired || 1)),
          )
        : 1;
    } catch (err) {
      console.error("maxRequiredTeamMembers error:", err);
      return 1;
    }
  }, [booking]);

  // Cancelled Status Check
  const isCancelled =
    booking?.bookingDetails?.status === "Customer Cancelled" ||
    booking?.bookingDetails?.status === "Admin Cancelled" ||
    booking?.bookingDetails?.status === "Cancelled";

  // ✅ "New lead" mode: no vendor has accepted yet AND lead isn't cancelled.
  // Once any invitedVendor responds with "accepted" (or assignedProfessional
  // gains an acceptedDate via the legacy flow), the lead transitions to
  // ongoing and we render the existing Vendor Assign card instead.
  const acceptedInvite = (booking?.invitedVendors || []).find(
    (iv) =>
      String(iv?.responseStatus || "")
        .toLowerCase()
        .trim() === "accepted",
  );
  const isNewLead =
    !!booking && !isCancelled && !acceptedInvite && !booking?.assignedProfessional?.acceptedDate;

  // #7a — Total Amount Paid = the actual money received, taken from the payments
  // ledger (which already includes the site-visit charge when it was collected).
  // The old `paidAmount + siteVisitCharges` double-counted the site visit for
  // bookings whose paidAmount already included it (a ₹2 charge showed as ₹4 for
  // both paid and refundable totals). Fall back to the milestone + site-visit
  // figures only for legacy bookings that have no payments ledger.
  const ledgerPaid = Array.isArray(booking?.payments)
    ? booking.payments.reduce((s, p) => s + Number(p?.amount ?? 0), 0)
    : 0;
  const paidAmount =
    ledgerPaid > 0
      ? ledgerPaid
      : Number(booking?.bookingDetails?.paidAmount ?? 0) +
        Number(booking?.bookingDetails?.siteVisitCharges ?? 0);
  const isrefundAmount = (booking?.bookingDetails?.refundAmount ?? 0) > 0;
  // #5 — how much can still be refunded = paid − already-refunded.
  const previousRefund = Number(booking?.bookingDetails?.refundAmount ?? 0);
  const refundable = Math.max(0, Number(paidAmount) - previousRefund);

  // #14 — "Cancel Lead" is allowed only before the vendor starts the
  // survey/job. Once started (Survey/Job Ongoing and beyond) the button is
  // removed. New leads (Pending) and pre-start ongoing leads can cancel.
  const CANCEL_ALLOWED_STATUSES = [
    "pending",
    "confirmed",
    "rescheduled",
    "customer unreachable",
  ];
  const canCancelLead =
    !isCancelled &&
    CANCEL_ALLOWED_STATUSES.includes(
      String(booking?.bookingDetails?.status || "").toLowerCase(),
    );

  const totalAmount = booking?.bookingDetails?.finalTotal;
  const fullamountYetToPay = booking?.bookingDetails?.amountYetToPay;
  const paymentLinkUrl = booking?.bookingDetails?.paymentLink?.url || "";

  const canChangeVendor =
    !isCancelled &&
    booking?.assignedProfessional &&
    booking?.assignedProfessional?.acceptedDate;

  const bookingStatus =
    booking?.bookingDetails?.status || booking?.status || "";
  const canReschedule =
    !isCancelled &&
    RESCHEDULE_ALLOWED_STATUSES.includes(String(bookingStatus).toLowerCase());

  const isTeamMismatch =
    vendorTeamCount > 0 && vendorTeamCount < maxRequiredTeamMembers;

  const installmentInfo = computeInstallmentCashDue(booking);
  const installmentDue = asNum(installmentInfo?.amountYetToPay);

  // ✅ IMPORTANT: keep your old behaviour for pay via cash
  // (If you want condition stricter, uncomment the canPay + due check)
  const isHousePainting = booking?.serviceType === "house_painting";

  const secondRequestAmount =
    booking?.bookingDetails?.secondPayment?.requestedAmount;

  const finalRequestAmount =
    booking?.bookingDetails?.finalPayment?.requestedAmount;

  const shouldShowPayViaCash =
    asNum(fullamountYetToPay) > 0 &&
    asNum(totalAmount) > 0 &&
    (isHousePainting
      ? asNum(secondRequestAmount) > 0
      : asNum(finalRequestAmount) > 0);

  // Amount Yet to Pay Logic
  const amountYetToPay =
    isCancelled && refundAmount > 0 ? 0 : paymentDetails.amountYetToPay;

  // -----------------------------
  // Fetch booking
  // -----------------------------
  const fetchBooking = async () => {
    try {
      if (!bookingId) {
        setError("Missing booking id");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      const res = await fetch(
        `${BASE_URL}/bookings/get-bookings-by-bookingid/${bookingId}`,
      );

      if (!res.ok) {
        throw new Error(`Booking API error: ${res.status} ${res.statusText}`);
      }

      const payload = await res.json();
      const normalized = payload.booking ? payload.booking : payload;

      setBooking(normalized);

      const firstPayment = normalized?.bookingDetails?.firstPayment || {};
      const siteVisitPayment =
        normalized?.bookingDetails?.siteVisitPayment || {};

      // Check if the first payment is paid and if the amounts match
      const firstPaymentStatus = getPaymentStatus(firstPayment);
      const firstPaymentAmount = asNum(firstPayment?.amount);
      const firstPaymentRequestedAmount = asNum(firstPayment?.requestedAmount);

      const siteVisitStatus = getPaymentStatus(siteVisitPayment);

      // Set state based on the payment status
      setSiteVisitPaid(siteVisitStatus === "paid");
      setFirstPaymentPaid(
        firstPaymentStatus === "paid" &&
          firstPaymentAmount === firstPaymentRequestedAmount,
      );

      setRefundAmount(normalized?.bookingDetails?.refundAmount || 0);
      // Set payment details state
      setPaymentDetails({
        totalAmount: asNum(normalized?.bookingDetails?.finalTotal),
        amountPaid: asNum(normalized?.bookingDetails?.paidAmount),
        amountYetToPay: asNum(normalized?.bookingDetails?.amountYetToPay),
        paymentId: "",
      });
    } catch (err) {
      console.error("Booking fetch error:", err);
      setError(err.message || "Failed to fetch booking");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  // -----------------------------
  // ✅ NEW: Quotes + Measurements Fetch (merged safely)
  // -----------------------------
  const fetchQuotesByLeadAndVendor = async (leadId, vendorId) => {
    try {
      if (!leadId || !vendorId) return;

      setQuotesLoading(true);
      setQuotesError(null);

      const url = `${BASE_URL}/quotations/quotes-list-by-id?leadId=${leadId}&vendorId=${vendorId}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok)
        throw new Error(data?.message || "Failed to fetch quotations");

      const list = data?.data?.list || [];
      setQuotes(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("fetchQuotesByLeadAndVendor error:", err);
      setQuotes([]);
      setQuotesError(err.message || "Failed to fetch quotations");
    } finally {
      setQuotesLoading(false);
    }
  };

  const fetchMeasurementsByLeadId = async (leadId) => {
    try {
      if (!leadId) return;

      setMeasurementsLoading(true);
      setMeasurementsError(null);

      const res = await fetch(
        `${BASE_URL}/measurements/get-measurements-by-leadId/${leadId}`,
      );
      const data = await res.json();

      if (!res.ok)
        throw new Error(data?.message || "Failed to fetch measurements");

      const payload = data?.data ?? data?.measurements ?? data;

      const list = Array.isArray(payload)
        ? payload
        : payload && typeof payload === "object"
          ? [payload]
          : [];

      setMeasurements(list);
    } catch (err) {
      console.error("fetchMeasurementsByLeadId error:", err);
      setMeasurements([]);
      setMeasurementsError(err.message || "Failed to fetch measurements");
    } finally {
      setMeasurementsLoading(false);
    }
  };

  useEffect(() => {
    try {
      if (!booking) return;

      // measurements by leadId (your API)
      if (bookingId) fetchMeasurementsByLeadId(bookingId);

      // quotes by leadId + vendorId
      const vendorId = booking?.assignedProfessional?.professionalId;
      if (bookingId && vendorId)
        fetchQuotesByLeadAndVendor(bookingId, vendorId);
    } catch (err) {
      console.error("quotes/measurements effect error:", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking]);

  // -----------------------------
  // ✅ Notified Vendors (new-lead mode)
  // -----------------------------
  const fetchNotifiedVendors = async () => {
    try {
      if (!bookingId) return;
      setNotifiedLoading(true);
      setNotifiedError(null);

      const res = await fetch(
        `${BASE_URL}/bookings/notified-vendors/${bookingId}`,
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok)
        throw new Error(data?.message || "Failed to fetch notified vendors");

      setNotifiedVendors(Array.isArray(data?.data) ? data.data : []);
    } catch (err) {
      console.error("fetchNotifiedVendors error:", err);
      setNotifiedError(err?.message || "Failed to fetch notified vendors");
      setNotifiedVendors([]);
    } finally {
      setNotifiedLoading(false);
    }
  };

  // Pulls vendors of the booking's city for the matching service type.
  // Backend `serviceType` query is a case-insensitive substring match, so a
  // keyword token ("deep" / "paint") catches every label variant
  // Full city pool, NO filtering on pincode / wallet / team / KPI. This
  // populates the "Notify another vendor in this city" dropdown which is
  // an admin override — once admin decides to send a lead to a specific
  // vendor, they shouldn't be blocked by the eligibility pipeline that
  // gates the auto-fanout. Same service type, same city, not archived —
  // that's it.
  const fetchCityVendors = async () => {
    try {
      const city = resolveServiceCity(booking?.address?.city || "");
      if (!city) {
        setCityVendors([]);
        return;
      }

      setCityVendorsLoading(true);
      setCityVendorsError(null);

      const serviceTypeKeyword =
        booking?.serviceType === "deep_cleaning" ? "deep" : "paint";

      const res = await fetch(
        `${BASE_URL}/vendor/get-all-vendor?city=${encodeURIComponent(
          city,
        )}&serviceType=${encodeURIComponent(
          serviceTypeKeyword,
        )}&page=1&limit=500`,
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok && res.status !== 404) {
        throw new Error(data?.message || "Failed to fetch city vendors");
      }

      const list = Array.isArray(data?.vendor) ? data.vendor : [];
      const filtered = list.filter((v) => !v?.isArchived);
      setCityVendors(filtered);
    } catch (err) {
      console.error("fetchCityVendors error:", err);
      setCityVendorsError(err?.message || "Failed to fetch city vendors");
      setCityVendors([]);
    } finally {
      setCityVendorsLoading(false);
    }
  };

  // Pincode-aware fallback. Runs the backend's full eligibility pipeline
  // (pincode → radius → coins → KPI → team) for this booking. The
  // response carries the exact pool the auto-fanout would notify — we
  // render it under "Vendor Notified" when invitedVendors is empty so
  // admins always see who SHOULD have received the lead.
  const fetchNearbyEligibleVendors = async () => {
    try {
      const bookingId =
        booking?._id || booking?.id || booking?.bookingId || null;
      if (!bookingId) {
        setNearbyVendors([]);
        return;
      }
      const res = await fetch(
        `${BASE_URL}/bookings/nearby-eligible-vendors/${bookingId}`,
      );
      const data = await res.json().catch(() => ({}));
      const list = res.ok && Array.isArray(data?.data) ? data.data : [];
      setNearbyVendors(list);
    } catch (err) {
      console.error("fetchNearbyEligibleVendors error:", err);
      setNearbyVendors([]);
    }
  };

  useEffect(() => {
    try {
      if (!booking) return;

      // Always fetch the invited-vendor history — it should remain visible
      // even after a vendor accepts, so admin can audit who was offered
      // the lead. The "Notify another vendor" picker (which uses
      // cityVendors) is the only piece that's new-lead-only.
      fetchNotifiedVendors();
      if (isNewLead) {
        fetchCityVendors();
        // Pincode-matched fallback runs alongside — admins want to see
        // who should have been notified even when invitedVendors is
        // momentarily empty.
        fetchNearbyEligibleVendors();
      }
    } catch (err) {
      console.error("notified-vendors effect error:", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking, isNewLead]);

  // Auto-promote pincode-matched fallback → real notified vendors.
  //
  // When invitedVendors is empty but the pincode pool isn't, fire the
  // refanout endpoint once. That pushes each eligible vendor into
  // booking.invitedVendors with invitedAt = now, then we re-fetch the
  // notified list so each row gets the "Vendor Received: dd/mm/yyyy
  // hh:mm AM" timestamp the admin asked for.
  //
  // Guarded by a ref so we don't re-fire on every render. Skipped for
  // unpaid enquiries (the backend refuses fanout there anyway) and for
  // closed/ongoing leads (only "new lead" mode shows the fallback).
  const autoFanoutTriedRef = useRef(false);
  useEffect(() => {
    try {
      if (!isNewLead) return;
      if (!booking?._id) return;
      if (notifiedLoading || notifiedError) return;
      if (notifiedVendors.length > 0) return;
      if (nearbyVendors.length === 0) return;
      // Backend now accepts enquiries too — it shallow-clones the
      // booking with isEnquiry:false before fanning out, so the persisted
      // row's payment state is untouched. We just need it to run.
      if (autoFanoutTriedRef.current) return;
      autoFanoutTriedRef.current = true;

      const bid = booking._id;
      (async () => {
        try {
          const res = await fetch(
            `${BASE_URL}/bookings/refanout-lead/${bid}`,
            { method: "POST" },
          );
          if (res.ok) {
            await fetchNotifiedVendors();
          }
        } catch (e) {
          console.warn("auto refanout skipped:", e?.message || e);
        }
      })();
    } catch (e) {
      console.error("auto refanout effect failed:", e);
    }
    // setFetchNotifiedVendors is a stable closure here; ref guard limits
    // this to a single fire per page-load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isNewLead,
    booking,
    notifiedLoading,
    notifiedError,
    notifiedVendors.length,
    nearbyVendors.length,
  ]);

  // Reset the auto-fanout guard whenever the user opens a different
  // lead, so each booking gets its own one-shot fire.
  useEffect(() => {
    autoFanoutTriedRef.current = false;
  }, [booking?._id]);

  const handleNotifyChosenVendor = async () => {
    try {
      if (!selectedCityVendor) {
        alert("Please select a vendor first");
        return;
      }
      if (!bookingId) {
        alert("Missing bookingId");
        return;
      }

      setNotifying(true);

      const res = await fetch(`${BASE_URL}/bookings/notify-vendor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, vendorId: selectedCityVendor }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // 409 with alternativeVendors → backend rejected because the
        // chosen vendor is busy at this slot, and is suggesting others
        // who ARE free. Surface those so admin can pick without
        // bouncing back to the lead screen.
        if (
          res.status === 409 &&
          Array.isArray(data?.alternativeVendors) &&
          data.alternativeVendors.length
        ) {
          const list = data.alternativeVendors
            .map(
              (v, i) =>
                `${i + 1}. ${v.name || "(no name)"} — ${v.phone || ""} (${v.coinBalance ?? 0} coins)`,
            )
            .join("\n");
          alert(
            `${data.message}\n\nVendors free at this slot:\n${list}\n\nPick one from the dropdown and try again.`,
          );
        } else {
          alert(data?.message || "Failed to notify vendor");
        }
        return;
      }

      setSelectedCityVendor("");
      await fetchNotifiedVendors();
      await fetchBooking();

      alert(data?.message || "Vendor notified");
    } catch (err) {
      console.error("handleNotifyChosenVendor error:", err);
      alert(err?.message || "Failed to notify vendor");
    } finally {
      setNotifying(false);
    }
  };

  const handleViewQuote = (quote) => {
    try {
      if (!quote?.id) return;
      navigate(`/quote-details/${quote.id}`, {
        state: {
          quoteId: quote.id,
          leadId: bookingId,
          vendorId: booking?.assignedProfessional?.professionalId,
        },
      });
    } catch (err) {
      console.error("handleViewQuote error:", err);
      alert("Unable to open quote");
    }
  };

  // -----------------------------
  // Fetch vendors (FULL UPDATED)
  // -----------------------------
  const fetchAvailableVendors = async () => {
    try {
      setVendorsLoading(true);
      setVendorsError(null);

      const lat = booking?.address?.location?.coordinates?.[1];
      const lng = booking?.address?.location?.coordinates?.[0];

      if (lat == null || lng == null) {
        throw new Error("Booking location not available");
      }

      // ✅ CORRECT REQUIRED TEAM MEMBERS (your UI uses teamMembersRequired)
      const required =
        booking?.serviceType === "deep_cleaning"
          ? Number(maxRequiredTeamMembers || 1)
          : 1;

      const payload = {
        lat,
        lng,
        slotDate: booking?.selectedSlot?.slotDate,
        slotTime: booking?.selectedSlot?.slotTime,
        serviceType: booking?.serviceType,
      };

      // send to backend also (if your backend supports it)
      if (booking?.serviceType === "deep_cleaning") {
        payload.requiredTeamMembers = required;
      }

      const res = await fetch(`${BASE_URL}/vendor/get-available-vendor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || `Vendor API error: ${res.status}`);
      }

      const list = Array.isArray(data?.data) ? data.data : [];

      // ✅ Remove currently assigned vendor from list (recommended)
      const assignedVendorId =
        booking?.assignedProfessional?.professionalId ||
        booking?.assignedProfessional?._id ||
        "";

      // ✅ FRONTEND FILTER:
      // Deep Cleaning => show only vendors who have enough team
      // Other service types => show all
      const filtered =
        booking?.serviceType === "deep_cleaning"
          ? list
              .filter((v) => {
                try {
                  const available = Number(v?.availableTeamCount ?? 0);
                  return Number.isFinite(available) && available >= required;
                } catch {
                  return false;
                }
              })
              .filter((v) => String(v?._id || "") !== String(assignedVendorId)) // exclude assigned
          : list.filter(
              (v) => String(v?._id || "") !== String(assignedVendorId), // exclude assigned
            );

      setVendors(filtered);

      // ✅ If currently selected vendor not present after filtering, reset selection
      setSelectedVendor((prev) => {
        try {
          if (!prev) return prev;
          const exists = filtered.some((v) => String(v?._id) === String(prev));
          return exists ? prev : "";
        } catch {
          return "";
        }
      });
    } catch (err) {
      console.error("Available vendor fetch error:", err);
      setVendorsError(err?.message || "Failed to fetch available vendors");
      setVendors([]);
      setSelectedVendor("");
    } finally {
      setVendorsLoading(false);
    }
  };

  useEffect(() => {
    if (booking) fetchAvailableVendors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking, maxRequiredTeamMembers]);

  // -----------------------------
  // Fetch assigned vendor details
  // -----------------------------
  useEffect(() => {
    const fetchAssignedVendor = async () => {
      try {
        const vendorId = booking?.assignedProfessional?.professionalId;
        if (!vendorId) return;

        const res = await fetch(
          `${BASE_URL}/vendor/get-vendor-by-vendorId/${vendorId}`,
        );
        if (!res.ok) throw new Error("Failed to fetch vendor");

        const data = await res.json();
        setAssignedVendorDetails(data.vendor);

        const teamCount = Array.isArray(data.vendor?.team)
          ? data.vendor.team.length
          : 0;
        setVendorTeamCount(teamCount + 1);
      } catch (err) {
        console.error("Vendor fetch error:", err);
        setAssignedVendorDetails(null);
        setVendorTeamCount(0);
      }
    };

    fetchAssignedVendor();
  }, [booking]);

  // -----------------------------
  // Handlers
  // -----------------------------
  const handleOpenMaps = () => {
    try {
      const lat =
        booking?.address?.location?.coordinates?.[1] ??
        booking?.address?.location?.coordinates?.[0];
      const lng =
        booking?.address?.location?.coordinates?.[0] ??
        booking?.address?.location?.coordinates?.[1];

      if (lat && lng) {
        window.open(
          `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
          "_blank",
        );
        return;
      }

      if (booking?.address?.streetArea || booking?.address?.city) {
        const q =
          `${booking.address.streetArea || ""} ${booking.address.city || ""}`.trim();
        window.open(
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
          "_blank",
        );
        return;
      }

      alert("No valid location available for directions.");
    } catch (err) {
      console.error("Directions failed", err);
      alert("Failed to open directions");
    }
  };

  const handleCall = () => {
    try {
      const phone = booking?.customer?.phone;
      if (phone) window.location.href = `tel:${phone}`;
      else alert("No phone number available");
    } catch (err) {
      console.error("handleCall error:", err);
    }
  };

  const getOldVendorId = () => {
    // ✅ try all likely places (because your booking structure may differ)
    return (
      booking?.assignedProfessional?.professionalId ||
      booking?.assignedProfessional?._id ||
      ""
    );
  };

  const handleVendorChange = async (e) => {
    try {
      const newVendorId = e?.target?.value || "";
      setSelectedVendor(newVendorId);

      if (!newVendorId) return;

      const oldVendorId = getOldVendorId();

      if (!bookingId) {
        alert("Missing bookingId");
        return;
      }

      if (!oldVendorId) {
        alert(
          "Old vendor id not found in booking. Please refresh and try again.",
        );
        return;
      }

      if (String(oldVendorId) === String(newVendorId)) {
        alert("Selected vendor is already assigned.");
        return;
      }

      setChangingVendor(true);

      const payload = {
        bookingId, // from useParams
        oldVendorId, // current assigned vendor
        newVendorId, // selected vendor from dropdown
      };

      const res = await fetch(
        `${BASE_URL}/bookings/change-vendor/lead/vendor/replace`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.message || `Change vendor failed: ${res.status}`);
      }

      alert("Vendor changed successfully ✅");

      // ✅ refresh booking + available vendors list
      await fetchBooking();
      await fetchAvailableVendors();

      // optional: reset dropdown to placeholder
      setSelectedVendor("");
    } catch (err) {
      console.error("handleVendorChange error:", err);
      alert(err?.message || "Failed to change vendor");
    } finally {
      setChangingVendor(false);
    }
  };
  // ✅ UPDATED Cash Payment handler (installment wise + installmentStage)
  const handleCashPayment = async () => {
    try {
      const info = computeInstallmentCashDue(booking);
      const due = asNum(info?.amountYetToPay);

      if (!info?.canPay || !(due > 0)) {
        alert(info?.message || "No payable installment amount found.");
        return;
      }

      const payNow = asNum(cashPayment);

      if (!(payNow > 0)) {
        alert("Please enter a valid amount.");
        return;
      }

      if (payNow > due) {
        alert(`Amount cannot be more than ₹${due}`);
        return;
      }

      // const secondPayment = booking?.bookingDetails?.secondPayment || {};
      // const isAdditionalAmount =
      //   asNum(secondPayment?.amount) ===
      //     asNum(secondPayment?.requestedAmount) &&
      //   normStatus(secondPayment?.status) === "paid";

      const secondPayment = booking?.bookingDetails?.secondPayment || {};
      const paymentLink = booking?.bookingDetails?.paymentLink || {};

      // ✅ consider "final not requested" only when payment link is explicitly inactive
      const isPaymentLinkInactive = paymentLink?.isActive === false;
      console.log("isPaymentLinkInactive:", isPaymentLinkInactive);
      const isAdditionalAmount =
        isPaymentLinkInactive &&
        asNum(secondPayment?.amount) ===
          asNum(secondPayment?.requestedAmount) &&
        normStatus(secondPayment?.status) === "paid";

      const getInstallmentStage = () => {
        if (isAdditionalAmount) return "final";

        const key = String(info?.installmentKey || "").toLowerCase();
        const label = String(info?.installmentLabel || "").toLowerCase();

        if (key.includes("first")) return "first";
        if (key.includes("second")) return "second";
        if (key.includes("final")) return "final";

        if (label.includes("first")) return "first";
        if (label.includes("second")) return "second";
        if (label.includes("final")) return "final";

        return "first";
      };

      const installmentStage = getInstallmentStage();

      const payload = {
        bookingId,
        paymentMethod: "Cash",
        paidAmount: payNow,
        isAdditionalAmount,
        installmentStage,
      };

      console.log("Cash payment payload:", payload);

      const res = await fetch(
        `${BASE_URL}/bookings/update-manual-payment/cash/admin`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Cash payment failed");

      setCashPayment("");
      setCashPaymentPopup(false);

      await fetchBooking();
    } catch (err) {
      console.error("Cash payment error:", err);
      alert(err.message || "Failed to record cash payment");
    }
  };

  const handleCancelBooking = async () => {
    try {
      // Allow a refund of 0 (e.g. a new/unpaid lead has nothing to refund).
      const refundNum = Number(refundAmount);
      if (
        refundAmount === "" ||
        refundAmount === null ||
        refundAmount === undefined ||
        Number.isNaN(refundNum) ||
        refundNum < 0
      ) {
        showResult("Invalid Amount", "Please enter a valid refund amount.", false);
        return;
      }
      // #5 — never refund more than the customer paid minus prior refunds.
      if (refundNum > refundable) {
        showResult(
          "Amount Too High",
          `Refund cannot exceed the refundable amount (₹${refundable.toLocaleString(
            "en-IN",
          )}).`,
          false,
        );
        return;
      }

      const status = booking?.bookingDetails?.status;

      const payload = {
        bookingId: booking._id,
        refundAmount: Number(refundAmount),
      };

      let apiUrl = "";

      // ✅ CASE 1: Already cancelled → approve refund
      if (
        status === "Customer Cancelled" ||
        status === "Cancelled" ||
        status === "Admin Cancelled"
      ) {
        apiUrl = `${BASE_URL}/bookings/approve-cancel-booking/refund/admin`;
      }
      // ✅ CASE 2: Admin cancelling now
      else {
        apiUrl = `${BASE_URL}/bookings/cancel-booking-by-admin`;
      }

      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || `Cancel API failed: ${res.status}`);
      }

      setShowCancelPopup(false);
      await fetchBooking();
      showResult(
        "Lead Cancelled",
        Number(refundAmount) > 0
          ? `The lead has been cancelled and a refund of ₹${Number(
              refundAmount,
            ).toLocaleString("en-IN")} has been recorded.`
          : "The lead has been cancelled.",
      );
    } catch (err) {
      console.error("Cancel booking error:", err);
      showResult(
        "Action Failed",
        err?.message || "Failed to cancel booking / refund.",
        false,
      );
    }
  };

  // #5 — Standalone refund: records a refund WITHOUT cancelling the lead.
  // Validates the amount never exceeds paid − previous refunds.
  const handleRefund = async () => {
    const amt = Number(refundInput);
    if (refundInput === "" || Number.isNaN(amt) || amt <= 0) {
      alert("Please enter a valid refund amount");
      return;
    }
    if (amt > refundable) {
      alert(`Refund cannot exceed ₹${refundable.toLocaleString("en-IN")}`);
      return;
    }
    try {
      setRefunding(true);
      const res = await fetch(`${BASE_URL}/bookings/refund/admin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking._id, refundAmount: amt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || `Refund failed: ${res.status}`);
      }
      setShowRefundPopup(false);
      setRefundInput("");
      await fetchBooking();
      showResult(
        "Refund Processed",
        `A refund of ₹${amt.toLocaleString(
          "en-IN",
        )} has been recorded and a WhatsApp update has been sent to the customer.`,
      );
    } catch (err) {
      console.error("Refund error:", err);
      showResult("Refund Failed", err?.message || "Failed to process refund.", false);
    } finally {
      setRefunding(false);
    }
  };

  // #16 — Admin cancels a Pending Hiring: reverts the lead to Survey Completed
  // and deactivates the payment link. Confirmation is a styled popup.
  const handleCancelHiring = async () => {
    try {
      setCancellingHiring(true);
      const res = await fetch(
        `${BASE_URL}/bookings/cancel-pending-hiring/admin`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookingId: booking._id }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || `Cancel hiring failed: ${res.status}`);
      }
      setShowCancelHiringPopup(false);
      await fetchBooking();
      showResult(
        "Hiring Cancelled",
        "The pending hiring has been cancelled and the lead reverted to Survey Completed.",
      );
    } catch (err) {
      console.error("Cancel hiring error:", err);
      showResult("Action Failed", err?.message || "Failed to cancel hiring.", false);
    } finally {
      setCancellingHiring(false);
    }
  };

  // -----------------------------
  // UI states
  // -----------------------------
  if (loading) {
    return (
      <div
        style={{
          height: "80vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "column",
        }}
      >
        <div className="loader-dots">
          <span></span>
          <span></span>
          <span></span>
        </div>
        <p className="mt-3 text-muted">Loading booking details...</p>

        <style>{`
          .loader-dots span {
            width: 10px;
            height: 10px;
            margin: 0 4px;
            background: #DC3545;
            border-radius: 50%;
            display: inline-block;
            animation: pulse 1s infinite alternate;
          }
          .loader-dots span:nth-child(2) { animation-delay: 0.2s; }
          .loader-dots span:nth-child(3) { animation-delay: 0.4s; }
          @keyframes pulse {
            0% { transform: scale(1); opacity: 0.5; }
            100% { transform: scale(1.6); opacity: 1; }
          }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 20 }}>
        <p style={{ color: "red" }}>Error: {error}</p>
        <Button variant="secondary" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  const assigned = booking?.assignedProfessional;

  const addressStr = booking?.address
    ? `${booking.address.houseFlatNumber || ""}${
        booking.address.streetArea ? ", " + booking.address.streetArea : ""
      }`
    : "N/A";

  const formCreated =
    booking?.createdDate || booking?.bookingDetails?.bookingDate || null;
  const createdOn = formatIST(formCreated);

  const bookingSlotDate = booking?.selectedSlot?.slotDate;
  const bookingSlotTime =
    booking?.selectedSlot?.slotTime || booking?.bookingDetails?.bookingTime;

  // Original (first) slot the customer booked, preserved by the backend across
  // reschedules. Shown alongside the current slot so admin can see the
  // pre-reschedule booking date & time. Only present once the lead has been
  // rescheduled.
  const originalSlotDate = booking?.originalSlot?.slotDate;
  const originalSlotTime = booking?.originalSlot?.slotTime;
  const hasOriginalSlot = Boolean(originalSlotDate || originalSlotTime);
  // Hide it when it's identical to the current slot (no real reschedule).
  const isRescheduled =
    hasOriginalSlot &&
    (String(originalSlotDate || "") !== String(bookingSlotDate || "") ||
      String(originalSlotTime || "") !== String(bookingSlotTime || ""));

  const normalizedStatus = String(
    booking?.bookingDetails?.status || "",
  ).toLowerCase();
  const isProjectCompleted = normalizedStatus === "project completed";

  // console.log("assigned vendor", assigned?.profile);

  return (
    <div
      style={{
        paddingInline: 10,
        fontFamily: "'Poppins', sans-serif",
        paddingBottom: 90, // ✅ space for sticky actions bar
      }}
    >
      <Button
        variant="light"
        className="mb-1"
        size="sm"
        onClick={() => navigate(-1)}
      >
        <FaArrowLeft /> Back
      </Button>

      <div className="card shadow-sm border-0">
        <div className="card-body">
          {/* Status Badge */}
          {(() => {
            const status =
              booking?.bookingDetails?.status || booking?.status || "Pending";
            return (
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  width: "100%",
                  marginBottom: 20,
                }}
              >
                <div
                  style={{
                    padding: "10px 18px",
                    borderRadius: "12px",
                    backgroundColor: `${getStatusColor(status)}20`,
                    border: `1px solid ${getStatusColor(status)}`,
                    color: getStatusColor(status),
                    fontWeight: 600,
                    fontSize: "12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      width: "10px",
                      height: "10px",
                      backgroundColor: getStatusColor(status),
                      borderRadius: "50%",
                      display: "inline-block",
                    }}
                  />
                  {status}
                </div>
              </div>
            );
          })()}

          {/* Header area */}
          <div
            style={{
              background: "#fff",
              padding: "16px",
              borderRadius: 6,
              boxShadow: "0px 1px 2px rgba(0,0,0,0.06)",
              marginBottom: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
              }}
            >
              <div>
                <p
                  style={{ color: "#D44B4B", fontWeight: 700, marginBottom: 6 }}
                >
                  {booking?.service?.[0]?.category || "Unknown Service"}
                </p>

                <p style={{ fontWeight: 700, margin: 0 }}>
                  {booking?.customer?.name || "Unknown Customer"}
                </p>

                <p
                  style={{
                    color: "#6c757d",
                    fontSize: 13,
                    margin: "6px 0",
                    maxWidth: 900,
                  }}
                >
                  <FaMapMarkerAlt className="me-1" /> {addressStr}
                  <br />
                  {booking?.address?.landMark && (
                    <>
                      <span
                        style={{
                          fontWeight: 600,
                          color: "#363636ff",
                          paddingLeft: "20px",
                        }}
                      >
                        Landmark:{" "}
                      </span>
                      {booking.address.landMark}
                    </>
                  )}
                </p>

                <p style={{ color: "#6c757d", fontSize: 13, margin: 0 }}>
                  <FaPhone className="me-1" />{" "}
                  {booking?.customer?.phone || "N/A"}
                </p>
              </div>

              <div style={{ textAlign: "right" }}>
                {isRescheduled && (
                  <div style={{ fontSize: 11, color: "#9aa0a6", marginBottom: 2 }}>
                    Rescheduled
                  </div>
                )}
                <div style={{ fontSize: 14 }}>
                  {bookingSlotDate
                    ? new Date(bookingSlotDate).toLocaleDateString("en-GB")
                    : "N/A"}
                </div>

                <div style={{ fontWeight: 700, marginBottom: isRescheduled ? 4 : 8 }}>
                  {bookingSlotTime || "N/A"}
                </div>

                {/* Original booking slot, shown only after a reschedule. */}
                {isRescheduled && (
                  <div
                    style={{
                      fontSize: 11,
                      color: "#8a8f98",
                      marginBottom: 8,
                      lineHeight: 1.4,
                    }}
                  >
                    <span style={{ textDecoration: "line-through" }}>
                      Original:{" "}
                      {originalSlotDate
                        ? new Date(originalSlotDate).toLocaleDateString("en-GB")
                        : "N/A"}{" "}
                      {originalSlotTime || ""}
                    </span>
                  </div>
                )}

                <div
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <button
                    onClick={handleOpenMaps}
                    className="btn btn-sm btn-danger"
                    disabled={isCancelled}
                    style={{ borderRadius: 8, padding: "6px 12px" }}
                  >
                    Directions
                  </button>

                  <button
                    onClick={handleCall}
                    className="btn btn-sm btn-outline-danger"
                    style={{ borderRadius: 8, padding: "6px 12px" }}
                    disabled={isCancelled}
                  >
                    Call
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Main columns */}
          <div className="row">
            <div className="col-md-7">
              {/* Service Details */}
              <div className="card p-3 mb-3" style={{ borderRadius: 8 }}>
                <h6 className="fw-bold mb-2" style={{ fontSize: 14 }}>
                  Service Details
                </h6>
                <p
                  className="fw-bold mb-2"
                  style={{ fontSize: 13, marginLeft: 6, marginBottom: 6 }}
                >
                  {booking?.service?.[0]?.category === "Deep Cleaning" &&
                    " Deep Cleaning Packages"}
                </p>

                {Array.isArray(booking?.service) &&
                booking.service.length > 0 ? (
                  booking.service.map((s, index) => (
                    <div
                      key={index}
                      className="d-flex justify-content-between border-bottom pb-2 mb-2"
                      style={{ fontSize: 13 }}
                    >
                      <div>
                        <p className="mb-1 fw-semibold">• {s.serviceName}</p>
                        {s.subCategory && (
                          <p
                            className="text-muted mb-0"
                            style={{ fontSize: 12 }}
                          >
                            {s.subCategory}
                          </p>
                        )}
                      </div>

                      {booking?.serviceType === "deep_cleaning" && (
                        <div className="fw-bold text-end">
                          ₹{asNum(s.price ?? 0).toLocaleString("en-IN")}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-muted" style={{ fontSize: 12 }}>
                    No services found
                  </p>
                )}
              </div>

              {/* Payment Details */}
              <div className="card mb-3">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center">
                    <h6 className="fw-bold mb-0">Payment Summary</h6>
                    {/* Invoice icon replaces the old "Open Payment link" text (#3) */}
                    {paymentLinkUrl && (
                      <a
                        href={paymentLinkUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Open payment invoice"
                        style={{ color: "#d31a1a", fontSize: 18 }}
                      >
                        <FaFileInvoiceDollar />
                      </a>
                    )}
                  </div>

                  {/* If first payment is not paid, show only site visit charges */}
                  {!firstPaymentPaid && (
                    <>
                      <p style={{ fontSize: 12, marginBottom: "1%" }}>
                        <span className="text-muted">Site Visit Charges:</span>{" "}
                        <strong>
                          ₹
                          {asNum(
                            booking?.bookingDetails?.siteVisitCharges,
                          ).toLocaleString("en-IN")}
                        </strong>
                      </p>

                      {/* #5 — show the refund right below Site Visit Charges */}
                      {isrefundAmount && (
                        <p style={{ fontSize: 12, marginBottom: "1%" }}>
                          <span className="text-muted">Amount Refunded:</span>{" "}
                          <strong>
                            ₹{Number(refundAmount).toLocaleString("en-IN")}
                          </strong>
                        </p>
                      )}

                      <div style={{ marginTop: 10 }}>
                        {booking?.payments?.map((p, idx) => {
                          const payments = Array.isArray(booking?.payments)
                            ? booking.payments
                            : [];

                          const isCashMethod = (m) =>
                            String(m || "")
                              .toLowerCase()
                              .trim() === "cash";

                          const getPaymentId = (p) => {
                            if (!p) return "N/A";
                            if (isCashMethod(p.method)) return "CASH";
                            return p.providerRef || "N/A";
                          };

                          const getPaymentLabel = (p) => {
                            const purpose = String(p?.purpose || "")
                              .toLowerCase()
                              .trim();
                            const inst = String(p?.installment || "")
                              .toLowerCase()
                              .trim();

                            if (purpose === "site_visit")
                              return "Site Visit Charges";
                            if (inst === "first") return "First Payment";
                            if (inst === "second") return "Second Payment";
                            if (inst === "final") return "Final Payment";
                            return "Payment";
                          };
                          const label = getPaymentLabel(p);
                          const paymentId = getPaymentId(p);

                          const paidAt = p?.at
                            ? new Date(p.at)
                                .toLocaleString("en-GB", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  hour12: true,
                                })
                                .replace(",", "")
                                .replace(/\b(am|pm)\b/g, (m) => m.toUpperCase())
                            : "";

                          return (
                            <div
                              key={p._id || idx}
                              style={{
                                border: "1px solid #eef0f3",
                                borderRadius: 12,
                                padding: "6px 14px",
                                marginBottom: 10,
                                background: "#fff",
                                boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: 12,
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 4,
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 700,
                                      color: "#6c757d",
                                    }}
                                  >
                                    {label}
                                  </div>

                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 800,
                                      color: "#111",
                                    }}
                                  >
                                    ₹{asNum(p.amount).toLocaleString("en-IN")}
                                  </div>

                                  {paidAt ? (
                                    <div
                                      style={{ fontSize: 11, color: "#8a8f98" }}
                                    >
                                      Paid at {paidAt}
                                    </div>
                                  ) : null}
                                </div>

                                <div style={{ textAlign: "right" }}>
                                  <div
                                    style={{
                                      fontSize: 11,
                                      color: "#8a8f98",
                                      marginBottom: 6,
                                    }}
                                  >
                                    Payment ID
                                  </div>

                                  <div
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 8,
                                      padding: "2px 10px",
                                      borderRadius: 999,
                                      border: "1px solid #e9ecef",
                                      background: "#f8f9fa",
                                      fontSize: 10,
                                      fontWeight: 700,
                                      color: "#111",
                                    }}
                                  >
                                    <span>{paymentId}</span>

                                    {paymentId !== "N/A" &&
                                      paymentId !== "CASH" && (
                                        <FaCopy
                                          className="text-danger"
                                          style={{ cursor: "pointer" }}
                                          onClick={() =>
                                            navigator.clipboard.writeText(
                                              paymentId,
                                            )
                                          }
                                          title="Copy Payment ID"
                                        />
                                      )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Map Payments if the first payment is not paid */}
                      {/* {booking?.payments?.map((payment, index) => (
                        <div key={index} style={{ fontSize: 12 }}>
                          <div>
                            <span className="text-muted">Payment Method:</span>{" "}
                            <strong>{payment?.method}</strong>
                          </div>
                          <div>
                            <span className="text-muted">Payment Amount:</span>{" "}
                            <strong>
                              ₹{asNum(payment?.amount).toLocaleString("en-IN")}
                            </strong>
                          </div>
                        </div>
                      ))} */}
                    </>
                  )}

                  {/* If first payment is paid, show full payment details */}
                  {firstPaymentPaid && (
                    <>
                      <p style={{ fontSize: 12, marginBottom: 1 }}>
                        <span className="text-muted">Total Amount:</span>{" "}
                        <strong>
                          ₹{paymentDetails.totalAmount.toLocaleString("en-IN")}
                        </strong>
                      </p>

                      <p style={{ fontSize: 12, marginBottom: 1 }}>
                        <span className="text-muted">Amount Paid:</span>{" "}
                        <strong>
                          ₹{paymentDetails.amountPaid.toLocaleString("en-IN")}
                        </strong>
                      </p>

                      {!isCancelled && !isrefundAmount && (
                        <p style={{ fontSize: 12, marginBottom: 8 }}>
                          <span className="text-muted">
                            Amount Yet to Pay :
                          </span>{" "}
                          <strong>
                            ₹
                            {paymentDetails.amountYetToPay.toLocaleString(
                              "en-IN",
                            )}
                          </strong>
                        </p>
                      )}

                      {/* #5 — show refunds as a plain line like Total/Paid
                          (any refund, not only on cancelled leads). */}
                      {isrefundAmount && (
                        <p style={{ fontSize: 12, marginBottom: 8 }}>
                          <span className="text-muted">Amount Refunded:</span>{" "}
                          <strong>
                            ₹{Number(refundAmount).toLocaleString("en-IN")}
                          </strong>
                        </p>
                      )}

                      {/* Map Payments */}

                      <div style={{ marginTop: 10 }}>
                        {booking?.payments?.map((p, idx) => {
                          const payments = Array.isArray(booking?.payments)
                            ? booking.payments
                            : [];

                          const isCashMethod = (m) =>
                            String(m || "")
                              .toLowerCase()
                              .trim() === "cash";

                          const getPaymentId = (p) => {
                            if (!p) return "N/A";
                            if (isCashMethod(p.method)) return "CASH";
                            return p.providerRef || "N/A";
                          };

                          const getPaymentLabel = (p) => {
                            const purpose = String(p?.purpose || "")
                              .toLowerCase()
                              .trim();
                            const inst = String(p?.installment || "")
                              .toLowerCase()
                              .trim();

                            if (purpose === "site_visit")
                              return "Site Visit Charges";
                            if (inst === "first") return "First Payment";
                            if (inst === "second") return "Second Payment";
                            if (inst === "final") return "Final Payment";
                            return "Payment";
                          };
                          const label = getPaymentLabel(p);
                          const paymentId = getPaymentId(p);

                          const paidAt = p?.at
                            ? new Date(p.at)
                                .toLocaleString("en-GB", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  hour12: true,
                                })
                                .replace(",", "")
                                .replace(/\b(am|pm)\b/g, (m) => m.toUpperCase())
                            : "";

                          return (
                            <div
                              key={p._id || idx}
                              style={{
                                border: "1px solid #eef0f3",
                                borderRadius: 12,
                                padding: "6px 14px",
                                marginBottom: 10,
                                background: "#fff",
                                boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: 12,
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 4,
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 700,
                                      color: "#6c757d",
                                    }}
                                  >
                                    {label}
                                  </div>

                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 800,
                                      color: "#111",
                                    }}
                                  >
                                    ₹{asNum(p.amount).toLocaleString("en-IN")}
                                  </div>

                                  {paidAt ? (
                                    <div
                                      style={{ fontSize: 11, color: "#8a8f98" }}
                                    >
                                      Paid at {paidAt}
                                    </div>
                                  ) : null}
                                </div>

                                <div style={{ textAlign: "right" }}>
                                  <div
                                    style={{
                                      fontSize: 11,
                                      color: "#8a8f98",
                                      marginBottom: 6,
                                    }}
                                  >
                                    Payment ID
                                  </div>

                                  <div
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 8,
                                      padding: "2px 10px",
                                      borderRadius: 999,
                                      border: "1px solid #e9ecef",
                                      background: "#f8f9fa",
                                      fontSize: 10,
                                      fontWeight: 700,
                                      color: "#111",
                                    }}
                                  >
                                    <span>{paymentId}</span>

                                    {paymentId !== "N/A" &&
                                      paymentId !== "CASH" && (
                                        <FaCopy
                                          className="text-danger"
                                          style={{ cursor: "pointer" }}
                                          onClick={() =>
                                            navigator.clipboard.writeText(
                                              paymentId,
                                            )
                                          }
                                          title="Copy Payment ID"
                                        />
                                      )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {shouldShowPayViaCash && !isProjectCompleted && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        marginTop: 12,
                      }}
                    >
                      <button
                        onClick={() => {
                          try {
                            const info = computeInstallmentCashDue(booking);
                            if (info?.canPay)
                              setCashPayment(
                                String(asNum(info.amountYetToPay)),
                              );
                            else setCashPayment("");
                            setCashPaymentPopup(true);
                          } catch (err) {
                            console.error(err);
                            setCashPaymentPopup(true);
                          }
                        }}
                        style={{
                          padding: "6px 16px",
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#fff",
                          backgroundColor: "#000",
                          border: "1px solid #000",
                          borderRadius: 6,
                          cursor: "pointer",
                          boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                        }}
                      >
                        Pay via Cash
                      </button>
                    </div>
                  )}
                </div>

                {booking?.bookingDetails?.priceUpdateRequestedToAdmin && (
                  <AmountChangeCard
                    booking={booking?.bookingDetails}
                    bookingId={booking?._id}
                    fetchBooking={fetchBooking}
                  />
                )}
              </div>

              {/* Payment Details old */}
              {/* <div className="card mb-3" style={{ borderRadius: 8 }}>
                <div className="card-body">
                  <h6 className="fw-bold" style={{ fontSize: 14 }}>
                    old Payment Details
                  </h6>

                  {(() => {
                    const d = booking?.bookingDetails || {};
                    const statusText = String(
                      d.status || booking?.status || "",
                    ).toLowerCase();

                    const total = asNum(
                      d.finalTotal ??
                        d.finalTotalAmount ??
                        d.originalTotalAmount ??
                        d.bookingAmount ??
                        0,
                    );

                    const paid = asNum(d.paidAmount ?? 0);
                    const yet = asNum(d.amountYetToPay ?? 0);

                    const siteVisitCharges = asNum(d.siteVisitCharges ?? 0);

                    const payments = Array.isArray(booking?.payments)
                      ? booking.payments
                      : [];

                    const isCashMethod = (m) =>
                      String(m || "")
                        .toLowerCase()
                        .trim() === "cash";

                    const getPaymentId = (p) => {
                      if (!p) return "N/A";
                      if (isCashMethod(p.method)) return "CASH";
                      return p.providerRef || "N/A";
                    };

                    const getPaymentLabel = (p) => {
                      const purpose = String(p?.purpose || "")
                        .toLowerCase()
                        .trim();
                      const inst = String(p?.installment || "")
                        .toLowerCase()
                        .trim();

                      if (purpose === "site_visit") return "Site Visit Charges";
                      if (inst === "first") return "First Payment";
                      if (inst === "second") return "Second Payment";
                      if (inst === "final") return "Final Payment";
                      return "Payment";
                    };

                    const siteVisitPayment = payments.find((p) => {
                      const purpose = String(p?.purpose || "")
                        .toLowerCase()
                        .trim();
                      return purpose === "site_visit";
                    });

                    const showOnlySiteVisit =
                      total === 0 &&
                      [
                        "pending",
                        "confirmed",
                        "survey ongoing",
                        "survey completed",
                        "pending hiring",
                      ].some((s) =>
                        statusText.includes(String(s).toLowerCase()),
                      );

                    return (
                      <>
                        {showOnlySiteVisit ? (
                          <>
                            <p style={{ fontSize: 12, marginBottom: "1%" }}>
                              <span className="text-muted">
                                Site Visit Charges:
                              </span>{" "}
                              <strong>
                                ₹{siteVisitCharges.toLocaleString("en-IN")}
                              </strong>
                            </p>

                            <p style={{ fontSize: 12 }}>
                              <span className="text-muted">Payment ID:</span>{" "}
                              <strong>{getPaymentId(siteVisitPayment)}</strong>
                              {getPaymentId(siteVisitPayment) !== "N/A" &&
                                getPaymentId(siteVisitPayment) !== "CASH" && (
                                  <FaCopy
                                    className="ms-1 text-danger"
                                    style={{ cursor: "pointer" }}
                                    onClick={() =>
                                      navigator.clipboard.writeText(
                                        getPaymentId(siteVisitPayment),
                                      )
                                    }
                                  />
                                )}
                            </p>
                          </>
                        ) : (
                          <>
                            <p style={{ fontSize: 12, marginBottom: 1 }}>
                              <span className="text-muted">Total Amount:</span>{" "}
                              <strong>₹{total.toLocaleString("en-IN")}</strong>
                            </p>

                            <p style={{ fontSize: 12, marginBottom: 1 }}>
                              <span className="text-muted">Amount Paid:</span>{" "}
                              <strong>₹{paid.toLocaleString("en-IN")}</strong>
                            </p>

                            <p style={{ fontSize: 12, marginBottom: 8 }}>
                              <span className="text-muted">
                                Amount Yet to Pay :
                              </span>{" "}
                              <strong>₹{yet.toLocaleString("en-IN")}</strong>
                            </p>

               
                            {payments.length > 0 && (
                              <div style={{ marginTop: 10 }}>
                                {payments.map((p, idx) => {
                                  const label = getPaymentLabel(p);
                                  const paymentId = getPaymentId(p);

                                  const paidAt = p?.at
                                    ? new Date(p.at)
                                        .toLocaleString("en-GB", {
                                          day: "2-digit",
                                          month: "2-digit",
                                          year: "numeric",
                                          hour: "2-digit",
                                          minute: "2-digit",
                                          hour12: true,
                                        })
                                        .replace(",", "")
                                        .replace(/\b(am|pm)\b/g, (m) =>
                                          m.toUpperCase(),
                                        )
                                    : "";

                                  return (
                                    <div
                                      key={p._id || idx}
                                      style={{
                                        border: "1px solid #eef0f3",
                                        borderRadius: 12,
                                        padding: "6px 14px",
                                        marginBottom: 10,
                                        background: "#fff",
                                        boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                                      }}
                                    >
                                      <div
                                        style={{
                                          display: "flex",
                                          justifyContent: "space-between",
                                          alignItems: "center",
                                          gap: 12,
                                        }}
                                      >
                                        <div
                                          style={{
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: 4,
                                          }}
                                        >
                                          <div
                                            style={{
                                              fontSize: 12,
                                              fontWeight: 700,
                                              color: "#6c757d",
                                            }}
                                          >
                                            {label}
                                          </div>

                                          <div
                                            style={{
                                              fontSize: 12,
                                              fontWeight: 800,
                                              color: "#111",
                                            }}
                                          >
                                            ₹
                                            {asNum(p.amount).toLocaleString(
                                              "en-IN",
                                            )}
                                          </div>

                                          {paidAt ? (
                                            <div
                                              style={{
                                                fontSize: 11,
                                                color: "#8a8f98",
                                              }}
                                            >
                                              Paid at {paidAt}
                                            </div>
                                          ) : null}
                                        </div>

                                        <div style={{ textAlign: "right" }}>
                                          <div
                                            style={{
                                              fontSize: 11,
                                              color: "#8a8f98",
                                              marginBottom: 6,
                                            }}
                                          >
                                            Payment ID
                                          </div>

                                          <div
                                            style={{
                                              display: "inline-flex",
                                              alignItems: "center",
                                              gap: 8,
                                              padding: "2px 10px",
                                              borderRadius: 999,
                                              border: "1px solid #e9ecef",
                                              background: "#f8f9fa",
                                              fontSize: 10,
                                              fontWeight: 700,
                                              color: "#111",
                                            }}
                                          >
                                            <span>{paymentId}</span>

                                            {paymentId !== "N/A" &&
                                              paymentId !== "CASH" && (
                                                <FaCopy
                                                  className="text-danger"
                                                  style={{ cursor: "pointer" }}
                                                  onClick={() =>
                                                    navigator.clipboard.writeText(
                                                      paymentId,
                                                    )
                                                  }
                                                  title="Copy Payment ID"
                                                />
                                              )}
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        )}

                        {paymentLinkUrl && (
                          <div
                            style={{ display: "flex", justifyContent: "flex-end" }}
                          >
                            <a
                              href={paymentLinkUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Open payment invoice"
                              style={{ color: "#d31a1a", fontSize: 18 }}
                            >
                              <FaFileInvoiceDollar />
                            </a>
                          </div>
                        )}

                        {shouldShowPayViaCash && !isProjectCompleted && (
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "flex-end",
                              marginTop: 12,
                            }}
                          >
                            <button
                              onClick={() => {
                                try {
                                  const info =
                                    computeInstallmentCashDue(booking);
                                  if (info?.canPay)
                                    setCashPayment(
                                      String(asNum(info.amountYetToPay)),
                                    );
                                  else setCashPayment("");
                                  setCashPaymentPopup(true);
                                } catch (err) {
                                  console.error(err);
                                  setCashPaymentPopup(true);
                                }
                              }}
                              style={{
                                padding: "6px 16px",
                                fontSize: 13,
                                fontWeight: 600,
                                color: "#fff",
                                backgroundColor: "#000",
                                border: "1px solid #000",
                                borderRadius: 6,
                                cursor: "pointer",
                                boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                              }}
                            >
                              Pay via Cash
                            </button>
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {booking?.bookingDetails?.priceUpdateRequestedToAdmin && (
                    <AmountChangeCard
                      booking={booking?.bookingDetails}
                      bookingId={booking?._id}
                      fetchBooking={fetchBooking}
                    />
                  )}
                </div>
              </div> */}

              {/* Form Details */}
              <div className="card mt-3" style={{ borderRadius: 8 }}>
                <div className="card-body">
                  <h6 className="fw-bold" style={{ fontSize: 14 }}>
                    Form Details
                  </h6>
                  <p style={{ fontSize: 13, margin: "4px 0" }}>
                    <span className="text-muted">Form Name:</span>{" "}
                    <strong>{booking?.formName || "—"}</strong>
                  </p>
                  <p style={{ fontSize: 13, margin: 0 }}>
                    <span className="text-muted">
                      Form Filling Date &amp; Time:
                    </span>{" "}
                    <strong>
                      {createdOn.d} : {createdOn.t}
                    </strong>
                  </p>
                </div>
              </div>

              {/* ✅ Sticky Actions Bar (professional, does NOT hide behind sidebar)
                  #4 — the bar also stays for a completed project when there is
                  still something to refund; only the Refund button shows then. */}
              {(!isProjectCompleted || refundable > 0) && (
                <div
                  style={{
                    // position: "sticky",
                    // bottom: 10,
                    zIndex: 5,
                    marginTop: 14,
                    background: "#fff",
                    // border: "1px solid #eef0f3",
                    borderRadius: 14,
                    // padding: "10px 12px",
                    // boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                    display: "flex",
                    gap: 10,
                    alignItems: "center",
                    flexWrap: "wrap",
                    // justifyContent: "flex-end",
                  }}
                >
                  {!isProjectCompleted && canChangeVendor && (
                    <select
                      className="form-select"
                      style={{ width: 220, borderRadius: 10, fontSize: "12px" }}
                      value={selectedVendor}
                      onChange={handleVendorChange}
                      disabled={vendorsLoading || changingVendor}
                    >
                      <option value="">
                        {changingVendor
                          ? "Changing vendor..."
                          : "Change Vendor"}
                      </option>
                      {vendorsLoading && (
                        <option disabled>Loading vendors...</option>
                      )}
                      {vendorsError && <option disabled>{vendorsError}</option>}
                      {vendors.map((v) => (
                        <option key={v._id} value={v._id}>
                          {v.vendor.vendorName} (Team: {v.availableTeamCount})
                        </option>
                      ))}
                    </select>
                  )}

                  {!isProjectCompleted && canReschedule && (
                    <button
                      className="btn btn-sm btn-secondary"
                      style={{
                        borderRadius: 10,
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                      onClick={() => setShowRescheduleModal(true)}
                    >
                      Reschedule
                    </button>
                  )}

                  {!isProjectCompleted && !isCancelled && (
                    <button
                      className="btn btn-sm btn-secondary"
                      style={{
                        borderRadius: 10,
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                      onClick={() => setShowEditModal(true)}
                    >
                      Edit
                    </button>
                  )}

                  {/* #14 — Cancel Lead only before the vendor starts the
                      survey/job (new + pre-start ongoing leads). It cancels the
                      lead exactly as before. */}
                  {canCancelLead && (
                    <button
                      className="btn btn-sm btn-danger"
                      style={{
                        borderRadius: 10,
                        fontSize: "12px",
                        fontWeight: 800,
                      }}
                      onClick={() => {
                        // #5 — the input captures the ADDITIONAL refund now
                        // (backend accumulates), so start it empty rather than
                        // pre-filling the already-refunded total.
                        setRefundAmount("");
                        setShowCancelPopup(true);
                      }}
                    >
                      Cancel Lead
                    </button>
                  )}

                  {/* #5 — Refund is now its OWN action: it only records a refund
                      and never cancels the lead. Available whenever the customer
                      has an un-refunded balance (incl. New Leads). */}
                  {refundable > 0 && (
                    <button
                      className="btn btn-sm btn-warning"
                      style={{
                        borderRadius: 10,
                        fontSize: "12px",
                        fontWeight: 800,
                      }}
                      onClick={() => {
                        setRefundInput("");
                        setShowRefundPopup(true);
                      }}
                    >
                      Refund
                    </button>
                  )}

                  {/* #16 — cancel a pending hiring (revert to Survey Completed) */}
                  {booking?.bookingDetails?.status === "Pending Hiring" && (
                    <button
                      className="btn btn-sm btn-outline-danger"
                      style={{
                        borderRadius: 10,
                        fontSize: "12px",
                        fontWeight: 800,
                      }}
                      onClick={() => setShowCancelHiringPopup(true)}
                    >
                      Cancel Hiring
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right Column */}
            <div className="col-md-5">
              {isNewLead ? (
                /* Vendor Notified (new-lead mode) */
                <div
                  className="card"
                  style={{
                    borderRadius: 8,
                    minHeight: 280,
                    border: "1px solid #e0e0e0",
                  }}
                >
                  <div className="card-body">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 10,
                      }}
                    >
                      <h6 className="fw-bold mb-0" style={{ fontSize: 14 }}>
                        Vendor Notified
                      </h6>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "4px 10px",
                          borderRadius: 999,
                          border: "1px solid #e9ecef",
                          background: "#f8f9fa",
                          color: "#6c757d",
                        }}
                      >
                        {notifiedLoading
                          ? "Loading..."
                          : `${notifiedVendors.length} Vendor${notifiedVendors.length === 1 ? "" : "s"}`}
                      </span>
                    </div>

                    {notifiedError && (
                      <div
                        style={{
                          fontSize: 12,
                          color: "#dc3545",
                          background: "#fdecea",
                          border: "1px solid #f5c2c7",
                          padding: "8px 10px",
                          borderRadius: 8,
                          marginBottom: 10,
                        }}
                      >
                        {notifiedError}
                      </div>
                    )}

                    {!notifiedLoading &&
                      !notifiedError &&
                      notifiedVendors.length === 0 &&
                      // Pincode-matched fallback. Renders the same
                      // vendor-row card style as the notified list, so
                      // admins can see who SHOULD have received this
                      // lead when invitedVendors hasn't filled in yet
                      // (unpaid enquiry, fanout pending, etc.). Falls
                      // through to "No vendors notified yet." when the
                      // pincode pool is also empty.
                      (nearbyVendors.length > 0 ? (
                        <div
                          style={{
                            maxHeight: 280,
                            overflowY: "auto",
                            paddingRight: 4,
                          }}
                        >
                          {nearbyVendors.map((nv) => (
                            <div
                              key={nv.vendorId}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 12,
                                padding: "10px 8px",
                                border: "1px solid #eef0f3",
                                borderRadius: 10,
                                marginBottom: 8,
                                background: "#fff",
                              }}
                            >
                              <img
                                src={nv.profileImage || vendorImg}
                                alt={nv.name}
                                onError={(e) => {
                                  e.currentTarget.src = vendorImg;
                                }}
                                style={{
                                  width: 44,
                                  height: 44,
                                  borderRadius: "50%",
                                  objectFit: "cover",
                                  flexShrink: 0,
                                }}
                              />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: 13,
                                    fontWeight: 700,
                                    color: "#111",
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                  title={nv.name}
                                >
                                  {nv.name}
                                </div>
                                <div
                                  style={{ fontSize: 11, color: "#8a8f98" }}
                                >
                                  {nv.serviceType || nv.city || ""}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm"
                                style={{ fontSize: 11, padding: "4px 10px" }}
                                onClick={() =>
                                  navigate(`/vendor-details/${nv.vendorId}`)
                                }
                              >
                                View Profile
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div
                          style={{
                            fontSize: 12,
                            color: "#6c757d",
                            background: "#f8f9fa",
                            border: "1px dashed #dee2e6",
                            padding: "10px 12px",
                            borderRadius: 8,
                          }}
                        >
                          No vendors notified yet.
                        </div>
                      ))}

                    {notifiedVendors.length > 0 && (
                      <div
                        style={{
                          maxHeight: 280,
                          overflowY: "auto",
                          paddingRight: 4,
                        }}
                      >
                        {notifiedVendors.map((nv) => (
                          <div
                            key={nv.vendorId}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 12,
                              padding: "10px 8px",
                              border: "1px solid #eef0f3",
                              borderRadius: 10,
                              marginBottom: 8,
                              background: "#fff",
                            }}
                          >
                            <img
                              src={nv.profileImage || vendorImg}
                              alt={nv.name}
                              onError={(e) => {
                                e.currentTarget.src = vendorImg;
                              }}
                              style={{
                                width: 44,
                                height: 44,
                                borderRadius: "50%",
                                objectFit: "cover",
                                flexShrink: 0,
                              }}
                            />

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: 13,
                                  fontWeight: 700,
                                  color: "#111",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                                title={nv.name}
                              >
                                {nv.name}
                              </div>

                              {nv.invitedAt && (
                                <div
                                  style={{ fontSize: 11, color: "#8a8f98" }}
                                >
                                  Vendor Received: {fmtIST(nv.invitedAt)}
                                </div>
                              )}

                              {nv.responseStatus &&
                                nv.responseStatus !== "pending" && (
                                  <span
                                    style={{
                                      display: "inline-block",
                                      marginTop: 4,
                                      padding: "2px 8px",
                                      borderRadius: 999,
                                      fontSize: 10,
                                      fontWeight: 700,
                                      textTransform: "capitalize",
                                      color:
                                        nv.responseStatus === "accepted"
                                          ? "#28a745"
                                          : nv.responseStatus === "declined"
                                            ? "#dc3545"
                                            : "#6c757d",
                                      background:
                                        nv.responseStatus === "accepted"
                                          ? "#e6f4ea"
                                          : nv.responseStatus === "declined"
                                            ? "#fdecea"
                                            : "#f8f9fa",
                                      border:
                                        nv.responseStatus === "accepted"
                                          ? "1px solid #b7e1c5"
                                          : nv.responseStatus === "declined"
                                            ? "1px solid #f5c2c7"
                                            : "1px solid #e9ecef",
                                    }}
                                  >
                                    {nv.responseStatus.replace(/_/g, " ")}
                                  </span>
                                )}
                            </div>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              style={{
                                borderRadius: 8,
                                fontSize: 11,
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                              onClick={() =>
                                navigate(`/vendor-details/${nv.vendorId}`)
                              }
                            >
                              View Profile
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <hr style={{ margin: "14px 0" }} />

                    <h6
                      className="fw-bold mb-2"
                      style={{ fontSize: 13 }}
                    >
                      Notify another vendor in this city
                    </h6>

                    {cityVendorsError && (
                      <div
                        style={{
                          fontSize: 12,
                          color: "#dc3545",
                          marginBottom: 8,
                        }}
                      >
                        {cityVendorsError}
                      </div>
                    )}

                    <select
                      className="form-select mb-2"
                      style={{ fontSize: 12 }}
                      value={selectedCityVendor}
                      onChange={(e) =>
                        setSelectedCityVendor(e?.target?.value || "")
                      }
                      disabled={cityVendorsLoading || notifying}
                    >
                      <option value="">
                        {cityVendorsLoading
                          ? "Loading vendors..."
                          : `Select a vendor (${cityVendors.length} in ${resolveServiceCity(booking?.address?.city) || "this city"})`}
                      </option>
                      {cityVendors.map((v) => {
                        const alreadyNotified = notifiedVendors.some(
                          (nv) => String(nv.vendorId) === String(v?._id),
                        );
                        const name =
                          v?.vendor?.vendorName || "Unnamed Vendor";
                        // Wallet balance + team availability are shown for the
                        // admin's reference ONLY — they do NOT filter the list.
                        // Every city vendor stays listed regardless of coins or
                        // team status so admin can override the auto-fanout and
                        // notify anyone. statusLabel comes from the backend
                        // (Live / Low Coins / Team Unavailable).
                        const coins = Number(v?.wallet?.coins || 0);
                        const teamCount = Array.isArray(v?.team)
                          ? v.team.length
                          : 0;
                        const availability = v?.statusLabel || "Live";
                        const meta = `${coins} coins · ${teamCount} team · ${availability}`;
                        return (
                          <option key={v._id} value={v._id}>
                            {`${name} — ${meta}${alreadyNotified ? " · already notified" : ""}`}
                          </option>
                        );
                      })}
                    </select>

                    <button
                      type="button"
                      className="btn btn-danger btn-sm w-100"
                      style={{
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                      disabled={!selectedCityVendor || notifying}
                      onClick={handleNotifyChosenVendor}
                    >
                      {notifying ? "Notifying..." : "Notify Vendor"}
                    </button>
                  </div>
                </div>
              ) : (
                /* Vendor Assign (ongoing mode) */
                <div
                  className="card"
                  style={{
                    borderRadius: 8,
                    minHeight: 280,
                    border: isTeamMismatch
                      ? "2px solid #dc3545"
                      : "1px solid #e0e0e0",
                    boxShadow: isTeamMismatch
                      ? "0 0 0 3px rgba(220,53,69,0.15)"
                      : "none",
                  }}
                >
                <div className="card-body text-center">
                  <h6
                    className="fw-bold"
                    style={{ fontSize: 14, textAlign: "left" }}
                  >
                    Vendor Assign
                  </h6>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      paddingTop: 8,
                    }}
                  >
                    <img
                      src={assigned?.profile || vendorImg}
                      alt="Vendor"
                      style={{
                        width: 70,
                        height: 70,
                        borderRadius: "50%",
                        objectFit: "cover",
                      }}
                    />
                    <p style={{ fontSize: 13, fontWeight: 700, marginTop: 8 }}>
                      {assigned?.name ||
                        assigned?.vendor?.vendorName ||
                        "Unassigned"}
                    </p>
                  </div>

                  <div style={{ textAlign: "left", marginTop: 12 }}>
                    <p className="mb-1" style={{ fontSize: 13 }}>
                      <span className="text-muted">Vendor Received:</span>{" "}
                      <strong>
                        {booking?.createdDate
                          ? fmtIST(booking.createdDate)
                          : "N/A"}
                      </strong>
                    </p>

                    <p className="mb-1" style={{ fontSize: 13 }}>
                      <span className="text-muted">Vendor Responded:</span>{" "}
                      <strong>
                        {assigned?.acceptedDate
                          ? `${new Date(assigned.acceptedDate)
                              .toLocaleDateString("en-GB", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                              })
                              .replace(
                                /,/g,
                                "",
                              )} ${assigned?.acceptedTime || ""}`.trim()
                          : "N/A"}
                      </strong>
                    </p>
                    <p className="mb-1" style={{ fontSize: 13 }}>
                      <span className="text-muted">Survey Started At:</span>{" "}
                      <strong>
                        {assigned?.startedDate
                          ? `${new Date(assigned.startedDate)
                              .toLocaleDateString("en-GB", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                              })
                              .replace(
                                /,/g,
                                "",
                              )} ${assigned?.startedTime || ""}`.trim()
                          : "N/A"}
                      </strong>
                    </p>
                    <p className="mb-1" style={{ fontSize: 13 }}>
                      <span className="text-muted">Survey Ended At:</span>{" "}
                      <strong>
                        {assigned?.endedDate
                          ? `${new Date(assigned.endedDate)
                              .toLocaleDateString("en-GB", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                              })
                              .replace(
                                /,/g,
                                "",
                              )} ${assigned?.endedTime || ""}`.trim()
                          : "N/A"}
                      </strong>
                    </p>

                    {/* Original (pre-reschedule) booking slot. Only shown once
                        the lead has actually been rescheduled. */}
                    {isRescheduled && (
                      <p className="mb-1" style={{ fontSize: 13 }}>
                        <span className="text-muted">
                          Original Booking Date &amp; Time:
                        </span>{" "}
                        <strong>
                          {originalSlotDate
                            ? new Date(originalSlotDate).toLocaleDateString(
                                "en-GB",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                },
                              )
                            : "N/A"}{" "}
                          {originalSlotTime || ""}
                        </strong>
                      </p>
                    )}
                  </div>

                  {isTeamMismatch && (
                    <div
                      style={{
                        background: "#fdecea",
                        color: "#b02a37",
                        border: "1px solid #f5c2c7",
                        borderRadius: 6,
                        padding: "8px 10px",
                        fontSize: 12,
                        fontWeight: 600,
                        marginTop: 10,
                        marginBottom: 8,
                        textAlign: "left",
                      }}
                    >
                      ⚠ Assigned vendor does not have enough team members for
                      this job.
                      <br />
                      Please change the vendor to continue.
                    </div>
                  )}

                  <div
                    style={{
                      marginTop: 10,
                      padding: "8px 10px",
                      borderRadius: 6,
                      background: "#f8f9fa",
                      border: "1px dashed #dee2e6",
                    }}
                  >
                    <p style={{ fontSize: 12, marginBottom: 4 }}>
                      <span className="text-muted">Required Team Members:</span>{" "}
                      <strong>{maxRequiredTeamMembers}</strong>
                    </p>

                    <p style={{ fontSize: 12, marginBottom: 0 }}>
                      <span className="text-muted">Vendor Team Available:</span>{" "}
                      <strong
                        style={{
                          color:
                            vendorTeamCount >= maxRequiredTeamMembers
                              ? "#28a745"
                              : "#dc3545",
                        }}
                      >
                        {vendorTeamCount}
                      </strong>
                    </p>
                  </div>
                </div>
                </div>
              )}

              {/* Notified vendor history — visible in ongoing mode too so
                  admin can see who else was invited. Read-only (the
                  "notify another vendor" picker only renders for new
                  leads, since broadcasting after acceptance is a
                  different flow handled by Change Vendor). */}
              {!isNewLead && notifiedVendors.length > 0 && (
                <div
                  className="card"
                  style={{
                    borderRadius: 8,
                    border: "1px solid #e0e0e0",
                    marginTop: 14,
                  }}
                >
                  <div className="card-body">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 10,
                      }}
                    >
                      <h6 className="fw-bold mb-0" style={{ fontSize: 14 }}>
                        Vendors Notified
                      </h6>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "4px 10px",
                          borderRadius: 999,
                          border: "1px solid #e9ecef",
                          background: "#f8f9fa",
                          color: "#6c757d",
                        }}
                      >
                        {notifiedLoading
                          ? "Loading..."
                          : `${notifiedVendors.length} Vendor${notifiedVendors.length === 1 ? "" : "s"}`}
                      </span>
                    </div>

                    <div
                      style={{
                        maxHeight: 280,
                        overflowY: "auto",
                        paddingRight: 4,
                      }}
                    >
                      {notifiedVendors.map((nv) => (
                        <div
                          key={nv.vendorId}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            padding: "10px 8px",
                            border: "1px solid #eef0f3",
                            borderRadius: 10,
                            marginBottom: 8,
                            background: "#fff",
                          }}
                        >
                          <img
                            src={nv.profileImage || vendorImg}
                            alt={nv.name}
                            onError={(e) => {
                              e.currentTarget.src = vendorImg;
                            }}
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: "50%",
                              objectFit: "cover",
                              flexShrink: 0,
                            }}
                          />

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 700,
                                color: "#111",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                              title={nv.name}
                            >
                              {nv.name}
                            </div>

                            {nv.invitedAt && (
                              <div style={{ fontSize: 11, color: "#8a8f98" }}>
                                Notified {fmtIST(nv.invitedAt)}
                              </div>
                            )}

                            {nv.responseStatus && (
                              <span
                                style={{
                                  display: "inline-block",
                                  marginTop: 4,
                                  padding: "2px 8px",
                                  borderRadius: 999,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  textTransform: "capitalize",
                                  color:
                                    nv.responseStatus === "accepted"
                                      ? "#28a745"
                                      : nv.responseStatus === "declined"
                                        ? "#dc3545"
                                        : "#6c757d",
                                  background:
                                    nv.responseStatus === "accepted"
                                      ? "#e6f4ea"
                                      : nv.responseStatus === "declined"
                                        ? "#fdecea"
                                        : "#f8f9fa",
                                  border:
                                    nv.responseStatus === "accepted"
                                      ? "1px solid #b7e1c5"
                                      : nv.responseStatus === "declined"
                                        ? "1px solid #f5c2c7"
                                        : "1px solid #e9ecef",
                                }}
                              >
                                {String(nv.responseStatus).replace(/_/g, " ")}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            style={{
                              borderRadius: 8,
                              fontSize: 11,
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                            }}
                            onClick={() =>
                              navigate(`/vendor-details/${nv.vendorId}`)
                            }
                          >
                            View Profile
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ✅ Measurement Summary (House Painting only) */}

              {isHousePainting && (
                <div
                  style={{
                    marginTop: 14,
                    border: "1px solid #eef0f3",
                    borderRadius: 14,
                    background: "#fff",
                    padding: "14px 14px",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                  }}
                >
                  {/* Header always visible — matches the Quotes Summary
                      card pattern. Used to be rendered inside the IIFE
                      that only ran when measurements existed, so the
                      empty state was just a dashed box with no title.
                      Now the title + count badge sit above the body
                      regardless of state. */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 10,
                    }}
                  >
                    <h6 className="fw-bold mb-0" style={{ fontSize: 14 }}>
                      Measurement Summary
                    </h6>

                    {measurementsLoading ? (
                      <span style={{ fontSize: 12, color: "#6c757d" }}>
                        Loading...
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 800,
                          padding: "4px 10px",
                          borderRadius: 999,
                          border: "1px solid #e9ecef",
                          background: "#f8f9fa",
                          color: "#6c757d",
                        }}
                      >
                        {(() => {
                          try {
                            const m =
                              measurements?.[measurements.length - 1] || {};
                            const rooms =
                              m?.rooms && typeof m.rooms === "object"
                                ? m.rooms
                                : {};
                            const n = Object.keys(rooms).length;
                            return `${n} Room${n === 1 ? "" : "s"}`;
                          } catch (e) {
                            return "0 Rooms";
                          }
                        })()}
                      </span>
                    )}
                  </div>

                  {measurementsLoading ? null : measurementsError ? (
                    // Admin wants both this card AND the Quotes Summary
                    // empty state to share the soft-pink look the
                    // Measurement card originally had — light red
                    // background, soft border. Quotes Summary mirrors
                    // this style below.
                    <div
                      style={{
                        fontSize: 12,
                        color: "#6c757d",
                        background: "#fdecea",
                        border: "1px solid #f5c2c7",
                        padding: "10px 12px",
                        borderRadius: 10,
                      }}
                    >
                      {measurementsError}
                    </div>
                  ) : measurements.length > 0 ? (
                    (() => {
                      try {
                        const m = measurements[measurements.length - 1] || {};
                        const rooms =
                          m?.rooms && typeof m.rooms === "object"
                            ? m.rooms
                            : {};

                        // ✅ Section-wise totals based on room.sectionType
                        const sumArr = (arr) => {
                          try {
                            if (!Array.isArray(arr)) return 0;
                            return arr.reduce(
                              (acc, it) =>
                                acc + asNum(it?.totalSqt ?? it?.area ?? 0),
                              0,
                            );
                          } catch (e) {
                            console.error("sumArr error:", e);
                            return 0;
                          }
                        };

                        const calcRoomTotal = (room) => {
                          try {
                            if (!room) return 0;
                            const walls = sumArr(room?.walls);
                            const ceilings = sumArr(room?.ceilings);
                            const others = sumArr(room?.measurements);
                            return walls + ceilings + others;
                          } catch (e) {
                            console.error("calcRoomTotal error:", e);
                            return 0;
                          }
                        };

                        let interior = 0;
                        let exterior = 0;
                        let others = 0;
                        let roomsCount = 0;

                        for (const roomName of Object.keys(rooms)) {
                          const room = rooms[roomName];
                          const sectionType = String(
                            room?.sectionType || "",
                          ).trim(); // Interior/Exterior/Others
                          const roomTotal = calcRoomTotal(room);

                          roomsCount += 1;

                          if (sectionType === "Interior") interior += roomTotal;
                          else if (sectionType === "Exterior")
                            exterior += roomTotal;
                          else if (sectionType === "Others")
                            others += roomTotal;
                          else others += roomTotal; // fallback when sectionType missing
                        }

                        const totalMeasurement =
                          asNum(interior) + asNum(exterior) + asNum(others);

                        const rowStyle = {
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "10px 0",
                          fontSize: 13,
                        };

                        return (
                          <>
                            <div
                              style={{
                                borderTop: "1px dashed #cfd4da",
                                marginBottom: 8,
                              }}
                            />

                            <div style={rowStyle}>
                              <span style={{ fontWeight: 600 }}>Interior</span>
                              <span style={{ fontWeight: 800 }}>
                                {asNum(interior)} sq ft
                              </span>
                            </div>

                            <div style={rowStyle}>
                              <span style={{ fontWeight: 600 }}>Exterior</span>
                              <span style={{ fontWeight: 800 }}>
                                {asNum(exterior)} sq ft
                              </span>
                            </div>

                            <div style={rowStyle}>
                              <span style={{ fontWeight: 600 }}>Others</span>
                              <span style={{ fontWeight: 800 }}>
                                {asNum(others)} sq ft
                              </span>
                            </div>

                            <div
                              style={{
                                borderTop: "1px dashed #cfd4da",
                                marginTop: 8,
                              }}
                            />

                            <div
                              style={{
                                ...rowStyle,
                                paddingTop: 14,
                                fontSize: 14,
                              }}
                            >
                              <span style={{ fontWeight: 900 }}>
                                Total Measurement
                              </span>
                              <span style={{ fontWeight: 900, color: "#111" }}>
                                {asNum(totalMeasurement)} sq ft
                              </span>
                            </div>
                          </>
                        );
                      } catch (err) {
                        console.error("measurement summary render error:", err);
                        return (
                          <div
                            style={{
                              fontSize: 12,
                              color: "#dc3545",
                              background: "#fdecea",
                              border: "1px solid #f5c2c7",
                              padding: "10px 12px",
                              borderRadius: 10,
                            }}
                          >
                            Unable to compute measurement summary.
                          </div>
                        );
                      }
                    })()
                  ) : (
                    <div
                      style={{
                        fontSize: 12,
                        color: "#6c757d",
                        background: "#fdecea",
                        border: "1px solid #f5c2c7",
                        padding: "10px 12px",
                        borderRadius: 10,
                      }}
                    >
                      Measurement not found.
                    </div>
                  )}
                </div>
              )}

              {/* ✅ Quotes Summary */}
              <div
                style={{
                  marginTop: 14,
                  border: "1px solid #eef0f3",
                  borderRadius: 14,
                  background: "#fff",
                  padding: "14px 14px",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 10,
                  }}
                >
                  <h6 className="fw-bold mb-0" style={{ fontSize: 14 }}>
                    Quotes Summary
                  </h6>

                  {quotesLoading ? (
                    <span style={{ fontSize: 12, color: "#6c757d" }}>
                      Loading...
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        padding: "4px 10px",
                        borderRadius: 999,
                        border: "1px solid #e9ecef",
                        background: "#f8f9fa",
                        color: "#6c757d",
                      }}
                    >
                      {quotes.length} Quote{quotes.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>

                {quotesError && (
                  <div
                    style={{
                      fontSize: 12,
                      color: "#dc3545",
                      background: "#fdecea",
                      border: "1px solid #f5c2c7",
                      padding: "8px 10px",
                      borderRadius: 10,
                    }}
                  >
                    {quotesError}
                  </div>
                )}

                {!quotesLoading && quotes.length === 0 && !quotesError && (
                  // Matches the Measurement Summary empty state — soft
                  // pink background per admin spec.
                  <div
                    style={{
                      fontSize: 12,
                      color: "#6c757d",
                      background: "#fdecea",
                      border: "1px solid #f5c2c7",
                      padding: "10px 12px",
                      borderRadius: 10,
                    }}
                  >
                    No quotations created yet.
                  </div>
                )}

                {!quotesLoading && quotes.length > 0 && (
                  <div
                    style={{
                      borderTop: "1px dashed #cfd4da",
                      marginTop: 8,
                      paddingTop: 10,
                    }}
                  >
                    {quotes.map((q, idx) => {
                      const isFinal = q?.finalized === true;
                      const amt = asNum(q?.amount ?? 0);

                      return (
                        <div
                          key={q?.id || idx}
                          style={{
                            padding: "12px 12px",
                            border: "1px solid #eef0f3",
                            borderRadius: 12,
                            marginBottom: 10,
                            background: isFinal ? "#fff5f5" : "#fff",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 12,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 4,
                            }}
                          >
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 900,
                                color: "#111",
                              }}
                            >
                              {q?.title || `Quote ${idx + 1}`}{" "}
                              {isFinal && (
                                <span
                                  style={{ color: "#dc3545", fontWeight: 900 }}
                                >
                                  (Final Quote)
                                </span>
                              )}
                            </div>

                            <div
                              style={{
                                fontSize: 12,
                                color: "#6c757d",
                                fontWeight: 700,
                              }}
                            >
                              ₹{amt.toLocaleString("en-IN")}
                            </div>
                          </div>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            style={{
                              borderRadius: 10,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                            onClick={() => handleViewQuote(q)}
                            title="View Quote"
                          >
                            <FaEye /> View
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cash Payment Popup */}
          {cashPaymentPopup && (
            <div
              className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
              style={{ background: "rgba(0,0,0,0.4)", zIndex: 9999 }}
            >
              <div
                className="bg-white p-4 rounded shadow"
                style={{ width: "380px" }}
              >
                <h6 className="fw-bold mb-2">Pay via Cash</h6>

                <div
                  style={{
                    background: "#f8f9fa",
                    border: "1px solid #e9ecef",
                    borderRadius: 8,
                    padding: "10px 12px",
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}
                  >
                    {installmentInfo?.installmentLabel || "Payment"}
                  </div>

                  <div style={{ fontSize: 13, marginBottom: 4 }}>
                    <span className="text-muted">Requested Amount:</span>{" "}
                    <strong>
                      ₹
                      {asNum(installmentInfo?.requestedAmount).toLocaleString(
                        "en-IN",
                      )}
                    </strong>
                  </div>

                  <div style={{ fontSize: 13 }}>
                    <span className="text-muted">
                      Amount Yet To Pay (This Installment):
                    </span>{" "}
                    <strong style={{ color: "#dc3545" }}>
                      ₹{installmentDue.toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>

                {installmentInfo?.canPay ? (
                  <>
                    <label className="form-label">
                      Amount (Max: ₹{installmentDue.toLocaleString("en-IN")})
                    </label>

                    <input
                      type="number"
                      className="form-control mb-2"
                      value={cashPayment}
                      min={1}
                      max={installmentDue}
                      onChange={(e) => {
                        try {
                          if (e.target.value === "") {
                            setCashPayment("");
                            return;
                          }
                          const v = Number(e.target.value);
                          const safe = !Number.isFinite(v)
                            ? ""
                            : Math.min(Math.max(v, 1), installmentDue);
                          setCashPayment(String(safe));
                        } catch (err) {
                          console.error("cash input change error:", err);
                        }
                      }}
                    />

                    <small className="text-muted">
                      You can pay partially, but not more than the remaining
                      amount for this installment.
                    </small>
                  </>
                ) : (
                  <div
                    style={{
                      marginTop: 8,
                      padding: "10px 12px",
                      borderRadius: 8,
                      background: "#fff3cd",
                      border: "1px solid #ffe69c",
                      color: "#856404",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    {installmentInfo?.message || "Wait for payment request."}
                  </div>
                )}

                <div className="d-flex justify-content-end gap-2 mt-3">
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={() => {
                      setCashPaymentPopup(false);
                      setCashPayment("");
                    }}
                  >
                    Close
                  </button>

                  <button
                    className="btn btn-danger btn-sm"
                    onClick={handleCashPayment}
                    disabled={!installmentInfo?.canPay || !(installmentDue > 0)}
                  >
                    Submit
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Cancel Popup */}
          {showCancelPopup && (
            <div
              className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
              style={{ background: "rgba(0,0,0,0.4)", zIndex: 9999 }}
            >
              <div
                className="bg-white p-4 rounded shadow"
                style={{ width: "360px" }}
              >
                <h6 className="fw-bold mb-3">Cancel Lead</h6>

                {/* #5 — same fields + over-refund guard as the Refund popup. */}
                <p className="mb-1" style={{ fontSize: 13 }}>
                  Total paid by customer :{" "}
                  <strong>₹{Number(paidAmount).toLocaleString("en-IN")}</strong>
                </p>
                {previousRefund > 0 && (
                  <p className="mb-1" style={{ fontSize: 13 }}>
                    Already refunded :{" "}
                    <strong>₹{previousRefund.toLocaleString("en-IN")}</strong>
                  </p>
                )}
                <p className="mb-2" style={{ fontSize: 13 }}>
                  Refundable :{" "}
                  <strong>₹{refundable.toLocaleString("en-IN")}</strong>
                </p>

                <label className="form-label">Refund Amount</label>
                <input
                  type="number"
                  className="form-control mb-3"
                  placeholder="Enter Refund Amount"
                  value={refundAmount}
                  max={refundable}
                  min={0}
                  onChange={(e) => {
                    try {
                      const value = Number(e.target.value);
                      if (value >= 0 && value <= refundable)
                        setRefundAmount(value);
                    } catch (err) {
                      console.error(err);
                    }
                  }}
                />

                <div className="d-flex justify-content-end gap-2">
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={() => setShowCancelPopup(false)}
                  >
                    Close
                  </button>

                  <button
                    className="btn btn-danger btn-sm"
                    onClick={handleCancelBooking}
                  >
                    Save & Cancel Booking
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* #5 — Refund popup (refund only, does not cancel) */}
          {showRefundPopup && (
            <div
              className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
              style={{ background: "rgba(0,0,0,0.4)", zIndex: 9999 }}
            >
              <div
                className="bg-white p-4 rounded shadow"
                style={{ width: "360px" }}
              >
                <h6 className="fw-bold mb-3">Refund</h6>

                <p className="mb-1" style={{ fontSize: 13 }}>
                  Total paid by customer :{" "}
                  <strong>₹{Number(paidAmount).toLocaleString("en-IN")}</strong>
                </p>
                {previousRefund > 0 && (
                  <p className="mb-1" style={{ fontSize: 13 }}>
                    Already refunded :{" "}
                    <strong>
                      ₹{previousRefund.toLocaleString("en-IN")}
                    </strong>
                  </p>
                )}
                <p className="mb-2" style={{ fontSize: 13 }}>
                  Refundable :{" "}
                  <strong>₹{refundable.toLocaleString("en-IN")}</strong>
                </p>

                <label className="form-label">Refund Amount</label>
                <input
                  type="number"
                  className="form-control mb-3"
                  placeholder="Enter Refund Amount"
                  value={refundInput}
                  max={refundable}
                  min={0}
                  onChange={(e) => setRefundInput(e.target.value)}
                />

                <div className="d-flex justify-content-end gap-2">
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={() => {
                      setShowRefundPopup(false);
                      setRefundInput("");
                    }}
                    disabled={refunding}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn btn-sm btn-warning"
                    onClick={handleRefund}
                    disabled={refunding}
                  >
                    {refunding ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* #5 — Styled result popup for cancel / refund / hiring outcomes */}
          {resultPopup && (
            <div
              className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
              style={{ background: "rgba(0,0,0,0.4)", zIndex: 10000 }}
            >
              <div
                className="bg-white p-4 rounded shadow text-center"
                style={{ width: "360px" }}
              >
                <div
                  style={{ fontSize: 34, marginBottom: 6 }}
                  aria-hidden="true"
                >
                  {resultPopup.ok ? "✅" : "⚠️"}
                </div>
                <h6 className="fw-bold mb-2">{resultPopup.title}</h6>
                <p style={{ fontSize: 13, color: "#444" }}>
                  {resultPopup.message}
                </p>
                <button
                  className={`btn btn-sm ${
                    resultPopup.ok ? "btn-success" : "btn-secondary"
                  } mt-2 px-4`}
                  onClick={() => setResultPopup(null)}
                >
                  OK
                </button>
              </div>
            </div>
          )}

          {/* #16 — Cancel Hiring confirm popup (styled) */}
          {showCancelHiringPopup && (
            <div
              className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
              style={{ background: "rgba(0,0,0,0.4)", zIndex: 9999 }}
            >
              <div
                className="bg-white p-4 rounded shadow"
                style={{ width: "360px" }}
              >
                <h6 className="fw-bold mb-2">Cancel Hiring</h6>
                <p style={{ fontSize: 13, color: "#444" }}>
                  Cancel this pending hiring? The lead reverts to{" "}
                  <strong>Survey Completed</strong> and the payment link is
                  deactivated. The vendor can mark hiring again afterwards.
                </p>
                <div className="d-flex justify-content-end gap-2 mt-3">
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={() => setShowCancelHiringPopup(false)}
                    disabled={cancellingHiring}
                  >
                    No, keep it
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={handleCancelHiring}
                    disabled={cancellingHiring}
                  >
                    {cancellingHiring ? "Cancelling..." : "Yes, Cancel Hiring"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Edit Modal */}
          {showEditModal && booking && (
            <EditLeadModal
              show={showEditModal}
              onClose={() => setShowEditModal(false)}
              booking={booking}
              onUpdated={(updatedBooking) => {
                try {
                  setBooking((prev) => ({
                    ...prev,
                    ...(updatedBooking || {}),
                  }));
                } catch (err) {
                  console.error("onUpdated error:", err);
                }
              }}
              title="Edit Lead"
            />
          )}

          {/* Reschedule Modal */}
          {showRescheduleModal && booking && (
            <RescheduleTimePickerModal
              booking={booking}
              onClose={() => setShowRescheduleModal(false)}
              onRescheduled={async (sel) => {
                try {
                  setBooking((prev) => ({
                    ...prev,
                    selectedSlot: {
                      ...(prev?.selectedSlot || {}),
                      slotDate: sel.slotDate,
                      slotTime: sel.slotTime,
                    },
                  }));
                  await fetchBooking();
                } catch (err) {
                  console.error("Post-reschedule refresh error:", err);
                }
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default OngoingLeadDetails;

// github copied

// import React, { useEffect, useState } from "react";
// import { useParams, useNavigate } from "react-router-dom";
// import vendorImg from "../assets/vendor3.png";
// import { FaPhone, FaMapMarkerAlt, FaCopy, FaArrowLeft } from "react-icons/fa";
// import { Button } from "react-bootstrap";
// import { BASE_URL } from "../utils/config";
// import EditLeadModal from "./EditLeadModal";
// import RescheduleTimePickerModal from "./RescheduleTimePickerModal"; // ✅ NEW
// import AmountChangeCard from "./AmountChangeCard";

// const getStatusColor = (status) => {
//   if (!status) return "#6c757d";
//   const s = status.toLowerCase();

//   if (s === "pending") return "#6c757d";
//   if (s === "confirmed") return "#0d6efd";
//   if (s === "job ongoing") return "#0d6efd";
//   if (s === "survey ongoing") return "#0d6efd";
//   if (s === "survey completed") return "#6f42c1";
//   if (s === "job completed") return "#28a745";

//   if (s === "customer cancelled") return "#dc3545";
//   if (s === "cancelled") return "#dc3545";
//   if (s === "admin cancelled") return "#b02a37";
//   if (s === "cancelled rescheduled") return "#b02a37";

//   if (s === "rescheduled") return "#6f42c1";

//   if (s === "customer unreachable") return "#fd7e14";
//   if (s === "pending hiring") return "#fd7e14";
//   if (s === "waiting for final payment") return "#fd7e14";

//   if (s === "hired") return "#0056b3";
//   if (s === "project ongoing") return "#0d6efd";
//   if (s === "project completed") return "#28a745";

//   if (s === "negotiation") return "#6610f2";
//   if (s === "set remainder") return "#20c997";

//   return "#6c757d";
// };

// const RESCHEDULE_ALLOWED_STATUSES = ["pending", "confirmed", "rescheduled"];

// const OngoingLeadDetails = () => {
//   const { bookingId } = useParams();
//   const navigate = useNavigate();

//   const [booking, setBooking] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState(null);

//   const [vendors, setVendors] = useState([]);
//   const [vendorsLoading, setVendorsLoading] = useState(false);
//   const [vendorsError, setVendorsError] = useState(null);

//   const [selectedVendor, setSelectedVendor] = useState("");
//   const [showEditModal, setShowEditModal] = useState(false);
//   const [showCancelPopup, setShowCancelPopup] = useState(false);

//   const [cashPaymentPopup, setCashPaymentPopup] = useState(false);
//   const [refundAmount, setRefundAmount] = useState("");
//   const [cashPayment, setCashPayment] = useState("");

//   const [showRescheduleModal, setShowRescheduleModal] = useState(false);

//   const [paymentDetails, setPaymentDetails] = useState({
//     totalAmount: 0,
//     amountPaid: 0,
//     paymentId: "",
//   });

//   const [assignedVendorDetails, setAssignedVendorDetails] = useState(null);
//   const [vendorTeamCount, setVendorTeamCount] = useState(0);

//   // -----------------------------
//   // Helpers
//   // -----------------------------
//   const asNum = (v) => {
//     const n = Number(v);
//     return Number.isFinite(n) ? n : 0;
//   };

//   const formatIST = (isoLike) => {
//     if (!isoLike) return { d: "N/A", t: "N/A" };
//     const d = new Date(isoLike);
//     if (isNaN(d.getTime())) return { d: "N/A", t: "N/A" };
//     return {
//       d: d.toLocaleDateString("en-GB", {
//         day: "2-digit",
//         month: "2-digit",
//         year: "numeric",
//         timeZone: "Asia/Kolkata",
//       }),
//       t: d.toLocaleTimeString("en-IN", {
//         hour: "2-digit",
//         minute: "2-digit",
//         hour12: true,
//         timeZone: "Asia/Kolkata",
//       }),
//     };
//   };

//   const normStatus = (s) =>
//     String(s || "")
//       .toLowerCase()
//       .trim();

//   const getRemaining = (p) => asNum(p?.remaining ?? p?.remaning ?? 0);
//   const getRequested = (p) => asNum(p?.requestedAmount ?? 0);

//   // -----------------------------
//   // ✅ FIXED installment calculator
//   // -----------------------------
//   const computeInstallmentCashDue = (booking) => {
//     try {
//       const d = booking?.bookingDetails || {};
//       const serviceType = booking?.serviceType;

//       const first = d.firstPayment || {};
//       const second = d.secondPayment || {};
//       const finalP = d.finalPayment || {};

//       const sequence =
//         serviceType === "deep_cleaning"
//           ? [
//               { key: "firstPayment", label: "First Payment", obj: first },
//               { key: "finalPayment", label: "Final Payment", obj: finalP },
//             ]
//           : [
//               { key: "firstPayment", label: "First Payment", obj: first },
//               { key: "secondPayment", label: "Second Payment", obj: second },
//               { key: "finalPayment", label: "Final Payment", obj: finalP },
//             ];

//       for (const item of sequence) {
//         const status = normStatus(item.obj?.status);
//         const requested = getRequested(item.obj);
//         const remaining = getRemaining(item.obj);

//         // already paid => next
//         if (status === "paid") continue;

//         // this is the installment we must pay now (earlier must finish first)
//         if (status === "pending") {
//           // ✅ FINAL PAYMENT PREPAYMENT CASE
//           if (
//             item.key === "finalPayment" &&
//             requested === 0 &&
//             asNum(d.amountYetToPay) > 0
//           ) {
//             return {
//               installmentKey: item.key,
//               installmentLabel: item.label,
//               requestedAmount: asNum(d.amountYetToPay),
//               amountYetToPay: asNum(d.amountYetToPay),
//               canPay: true,
//               message: "",
//             };
//           }

//           if (requested > 0) {
//             return {
//               installmentKey: item.key,
//               installmentLabel: item.label,
//               requestedAmount: requested,
//               amountYetToPay: requested,
//               canPay: true,
//               message: "",
//             };
//           }

//           return {
//             installmentKey: item.key,
//             installmentLabel: item.label,
//             requestedAmount: 0,
//             amountYetToPay: 0,
//             canPay: false,
//             message: `Wait for payment request for ${item.label}`,
//           };
//         }

//         if (status === "partial") {
//           if (remaining > 0) {
//             return {
//               installmentKey: item.key,
//               installmentLabel: item.label,
//               requestedAmount: requested,
//               amountYetToPay: remaining,
//               canPay: true,
//               message: "",
//             };
//           }
//           return {
//             installmentKey: item.key,
//             installmentLabel: item.label,
//             requestedAmount: requested,
//             amountYetToPay: 0,
//             canPay: false,
//             message: `Wait for payment request for ${item.label}`,
//           };
//         }

//         // other / unknown status
//         if (requested > 0) {
//           return {
//             installmentKey: item.key,
//             installmentLabel: item.label,
//             requestedAmount: requested,
//             amountYetToPay: requested,
//             canPay: true,
//             message: "",
//           };
//         }

//         return {
//           installmentKey: item.key,
//           installmentLabel: item.label,
//           requestedAmount: 0,
//           amountYetToPay: 0,
//           canPay: false,
//           message: `Wait for payment request for ${item.label}`,
//         };
//       }

//       // all paid
//       return {
//         installmentKey: "",
//         installmentLabel: "Payment",
//         requestedAmount: 0,
//         amountYetToPay: 0,
//         canPay: false,
//         message: "All installments are already paid.",
//       };
//     } catch (err) {
//       console.error("computeInstallmentCashDue error:", err);
//       return {
//         installmentKey: "",
//         installmentLabel: "Payment",
//         requestedAmount: 0,
//         amountYetToPay: 0,
//         canPay: false,
//         message: "Unable to compute installment due.",
//       };
//     }
//   };

//   // -----------------------------
//   // Derived states
//   // -----------------------------
//   const maxRequiredTeamMembers = Array.isArray(booking?.service)
//     ? Math.max(
//         ...booking.service.map((s) => Number(s.teamMembersRequired || 1)),
//       )
//     : 1;

//   const isCancelled = booking?.bookingDetails?.status?.includes("Cancelled");
//   const paidAmount = booking?.bookingDetails?.paidAmount ?? 0;
//   const isrefundAmount = booking?.bookingDetails?.refundAmount > 0;

//   const totalAmount = booking?.bookingDetails?.finalTotal;
//   const fullamountYetToPay = booking?.bookingDetails?.amountYetToPay;
//   const paymentLinkUrl = booking?.bookingDetails?.paymentLink?.url || "";

//   const canChangeVendor =
//     !isCancelled &&
//     booking?.assignedProfessional &&
//     booking?.assignedProfessional?.acceptedDate;

//   const bookingStatus =
//     booking?.bookingDetails?.status || booking?.status || "";
//   const canReschedule =
//     !isCancelled &&
//     RESCHEDULE_ALLOWED_STATUSES.includes(bookingStatus.toLowerCase());

//   const isTeamMismatch =
//     vendorTeamCount > 0 && vendorTeamCount < maxRequiredTeamMembers;

//   const installmentInfo = computeInstallmentCashDue(booking);
//   const installmentDue = asNum(installmentInfo?.amountYetToPay);

//   // const shouldShowPayViaCash =
//   //   asNum(fullamountYetToPay) > 0 &&
//   //   asNum(totalAmount) > 0 &&
//   //   installmentInfo?.canPay === true &&
//   //   installmentDue > 0;
//   const shouldShowPayViaCash =
//     asNum(fullamountYetToPay) > 0 && asNum(totalAmount) > 0;
//   // installmentInfo?.canPay === true &&
//   // installmentDue > 0;

//   // -----------------------------
//   // Fetch booking
//   // -----------------------------
//   const fetchBooking = async () => {
//     if (!bookingId) {
//       setError("Missing booking id");
//       setLoading(false);
//       return;
//     }
//     try {
//       setLoading(true);
//       setError(null);

//       const res = await fetch(
//         `${BASE_URL}/bookings/get-bookings-by-bookingid/${bookingId}`,
//       );
//       if (!res.ok) {
//         throw new Error(`Booking API error: ${res.status} ${res.statusText}`);
//       }
//       const payload = await res.json();
//       const normalized = payload.booking ? payload.booking : payload;

//       setBooking(normalized);

//       const paid = normalized?.bookingDetails?.paidAmount ?? 0;
//       const total =
//         normalized?.bookingDetails?.bookingAmount ??
//         normalized?.bookingDetails?.originalTotalAmount ??
//         0;

//       setPaymentDetails({
//         totalAmount: total,
//         amountPaid: paid,
//         paymentId: normalized?.bookingDetails?.otp
//           ? String(normalized.bookingDetails.otp)
//           : normalized?.bookingDetails?.paymentLink?.providerRef || "N/A",
//       });
//     } catch (err) {
//       console.error("Booking fetch error:", err);
//       setError(err.message || "Failed to fetch booking");
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     const load = async () => {
//       await fetchBooking();
//     };
//     load();
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [bookingId]);

//   // -----------------------------
//   // Fetch vendors
//   // -----------------------------
//   const fetchAvailableVendors = async () => {
//     try {
//       setVendorsLoading(true);
//       setVendorsError(null);

//       const lat = booking?.address?.location?.coordinates?.[1];
//       const lng = booking?.address?.location?.coordinates?.[0];

//       if (!lat || !lng) throw new Error("Booking location not available");

//       const payload = {
//         lat,
//         lng,
//         slotDate: booking?.selectedSlot?.slotDate,
//         slotTime: booking?.selectedSlot?.slotTime,
//         serviceType: booking?.serviceType,
//       };

//       if (booking?.serviceType === "deep_cleaning") {
//         payload.requiredTeamMembers = booking?.service?.reduce(
//           (max, s) => Math.max(max, s.teamMembers || 1),
//           1,
//         );
//       }

//       const res = await fetch(`${BASE_URL}/vendor/get-available-vendor`, {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify(payload),
//       });

//       if (!res.ok) throw new Error(`Vendor API error: ${res.status}`);

//       const data = await res.json();
//       setVendors(data.data || []);
//     } catch (err) {
//       console.error("Available vendor fetch error:", err);
//       setVendorsError(err.message);
//       setVendors([]);
//     } finally {
//       setVendorsLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (booking) fetchAvailableVendors();
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [booking]);

//   // -----------------------------
//   // Fetch assigned vendor details
//   // -----------------------------
//   useEffect(() => {
//     const fetchAssignedVendor = async () => {
//       try {
//         const vendorId = booking?.assignedProfessional?.professionalId;
//         if (!vendorId) return;

//         const res = await fetch(
//           `${BASE_URL}/vendor/get-vendor-by-vendorId/${vendorId}`,
//         );
//         if (!res.ok) throw new Error("Failed to fetch vendor");

//         const data = await res.json();
//         setAssignedVendorDetails(data.vendor);

//         const teamCount = Array.isArray(data.vendor?.team)
//           ? data.vendor.team.length
//           : 0;
//         setVendorTeamCount(teamCount + 1); // +1 main vendor
//       } catch (err) {
//         console.error("Vendor fetch error:", err);
//         setAssignedVendorDetails(null);
//         setVendorTeamCount(0);
//       }
//     };

//     fetchAssignedVendor();
//   }, [booking]);

//   // -----------------------------
//   // Handlers
//   // -----------------------------
//   const handleOpenMaps = () => {
//     try {
//       const lat =
//         booking?.address?.location?.coordinates?.[1] ??
//         booking?.address?.location?.coordinates?.[0];
//       const lng =
//         booking?.address?.location?.coordinates?.[0] ??
//         booking?.address?.location?.coordinates?.[1];

//       if (lat && lng) {
//         window.open(
//           `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
//           "_blank",
//         );
//         return;
//       }

//       if (booking?.address?.streetArea || booking?.address?.city) {
//         const q = `${booking.address.streetArea || ""} ${
//           booking.address.city || ""
//         }`.trim();
//         window.open(
//           `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
//             q,
//           )}`,
//           "_blank",
//         );
//         return;
//       }

//       alert("No valid location available for directions.");
//     } catch (err) {
//       console.error("Directions failed", err);
//       alert("Failed to open directions");
//     }
//   };

//   const handleCall = () => {
//     const phone = booking?.customer?.phone;
//     if (phone) window.location.href = `tel:${phone}`;
//     else alert("No phone number available");
//   };

//   const handleVendorChange = async () => {
//     alert("vendor change");
//   };

//   // ✅ UPDATED Cash Payment handler (installment wise + installmentStage)
//   const handleCashPayment = async () => {
//     try {
//       const info = computeInstallmentCashDue(booking);
//       const due = asNum(info?.amountYetToPay);

//       if (!info?.canPay || !(due > 0)) {
//         alert(info?.message || "No payable installment amount found.");
//         return;
//       }

//       const payNow = asNum(cashPayment);

//       if (!(payNow > 0)) {
//         alert("Please enter a valid amount.");
//         return;
//       }

//       if (payNow > due) {
//         alert(`Amount cannot be more than ₹${due}`);
//         return;
//       }

//       // ✅ isAdditionalAmount = true ONLY when:
//       // secondPayment.amount == secondPayment.requestedAmount AND status == paid
//       const secondPayment = booking?.bookingDetails?.secondPayment || {};
//       const isAdditionalAmount =
//         asNum(secondPayment?.amount) ===
//           asNum(secondPayment?.requestedAmount) &&
//         normStatus(secondPayment?.status) === "paid";

//       // ✅ derive installmentStage from label/key
//       const getInstallmentStage = () => {
//         // 1) if prePayment/additional => ALWAYS final
//         if (isAdditionalAmount) return "final";

//         // 2) otherwise based on current installment
//         const key = String(info?.installmentKey || "").toLowerCase();
//         const label = String(info?.installmentLabel || "").toLowerCase();

//         // prefer key match (more reliable)
//         if (key.includes("first")) return "first";
//         if (key.includes("second")) return "second";
//         if (key.includes("final")) return "final";

//         // fallback to label match
//         if (label.includes("first")) return "first";
//         if (label.includes("second")) return "second";
//         if (label.includes("final")) return "final";

//         // // safe fallback
//         // return "first";
//       };

//       const installmentStage = getInstallmentStage();

//       const payload = {
//         bookingId,
//         paymentMethod: "Cash",
//         paidAmount: payNow,
//         isAdditionalAmount, // ✅ true => prePayment
//         installmentStage, // ✅ REQUIRED now
//       };

//       const res = await fetch(
//         `${BASE_URL}/bookings/update-manual-payment/cash/admin`,
//         {
//           method: "POST",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify(payload),
//         },
//       );

//       const data = await res.json();
//       if (!res.ok) {
//         throw new Error(data?.message || "Cash payment failed");
//       }

//       alert("Cash payment recorded successfully");

//       setCashPayment("");
//       setCashPaymentPopup(false);

//       await fetchBooking();
//     } catch (err) {
//       console.error("Cash payment error:", err);
//       alert(err.message || "Failed to record cash payment");
//     }
//   };

//   // TODO: you referenced handleCancelBooking in your code; keep your existing function.
//   const handleCancelBooking = async () => {
//     try {
//       alert(
//         "Please paste your existing handleCancelBooking logic here (not included in your snippet).",
//       );
//     } catch (err) {
//       console.error(err);
//     }
//   };

//   // -----------------------------
//   // UI states
//   // -----------------------------
//   if (loading) {
//     return (
//       <div
//         style={{
//           height: "80vh",
//           display: "flex",
//           justifyContent: "center",
//           alignItems: "center",
//           flexDirection: "column",
//         }}
//       >
//         <div className="loader-dots">
//           <span></span>
//           <span></span>
//           <span></span>
//         </div>
//         <p className="mt-3 text-muted">Loading booking details...</p>

//         <style>{`
//         .loader-dots span {
//           width: 10px;
//           height: 10px;
//           margin: 0 4px;
//           background: #DC3545;
//           border-radius: 50%;
//           display: inline-block;
//           animation: pulse 1s infinite alternate;
//         }

//         .loader-dots span:nth-child(2) { animation-delay: 0.2s; }
//         .loader-dots span:nth-child(3) { animation-delay: 0.4s; }

//         @keyframes pulse {
//           0% { transform: scale(1); opacity: 0.5; }
//           100% { transform: scale(1.6); opacity: 1; }
//         }
//       `}</style>
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div style={{ padding: 20 }}>
//         <p style={{ color: "red" }}>Error: {error}</p>
//         <Button variant="secondary" onClick={() => window.location.reload()}>
//           Retry
//         </Button>
//       </div>
//     );
//   }

//   const assigned = booking?.assignedProfessional;

//   const addressStr = booking?.address
//     ? `${booking.address.houseFlatNumber || ""}${
//         booking.address.streetArea ? ", " + booking.address.streetArea : ""
//       }`
//     : "N/A";

//   const formCreated =
//     booking?.createdDate || booking?.bookingDetails?.bookingDate || null;
//   const createdOn = formatIST(formCreated);

//   const bookingSlotDate = booking?.selectedSlot?.slotDate;
//   const bookingSlotTime =
//     booking?.selectedSlot?.slotTime || booking?.bookingDetails?.bookingTime;

//   const normalizedStatus = (
//     booking?.bookingDetails?.status || ""
//   ).toLowerCase();
//   const isProjectCompleted = normalizedStatus === "project completed";

//   return (
//     <div style={{ paddingInline: 10, fontFamily: "'Poppins', sans-serif" }}>
//       <Button
//         variant="light"
//         className="mb-1"
//         size="sm"
//         onClick={() => navigate(-1)}
//       >
//         <FaArrowLeft /> Back
//       </Button>

//       <div className="card shadow-sm border-0">
//         <div className="card-body">
//           {/* Status Badge */}
//           {(() => {
//             const status =
//               booking?.bookingDetails?.status || booking?.status || "Pending";
//             return (
//               <div
//                 style={{
//                   display: "flex",
//                   justifyContent: "flex-end",
//                   width: "100%",
//                   marginBottom: 20,
//                 }}
//               >
//                 <div
//                   style={{
//                     padding: "10px 18px",
//                     borderRadius: "12px",
//                     backgroundColor: `${getStatusColor(status)}20`,
//                     border: `1px solid ${getStatusColor(status)}`,
//                     color: getStatusColor(status),
//                     fontWeight: 600,
//                     fontSize: "12px",
//                     display: "flex",
//                     alignItems: "center",
//                     gap: "8px",
//                   }}
//                 >
//                   <span
//                     style={{
//                       width: "10px",
//                       height: "10px",
//                       backgroundColor: getStatusColor(status),
//                       borderRadius: "50%",
//                       display: "inline-block",
//                     }}
//                   />
//                   {status}
//                 </div>
//               </div>
//             );
//           })()}

//           {/* Header area */}
//           <div
//             style={{
//               background: "#fff",
//               padding: "16px",
//               borderRadius: 6,
//               boxShadow: "0px 1px 2px rgba(0,0,0,0.06)",
//               marginBottom: 16,
//             }}
//           >
//             <div
//               style={{
//                 display: "flex",
//                 justifyContent: "space-between",
//                 alignItems: "flex-start",
//               }}
//             >
//               <div>
//                 <p
//                   style={{ color: "#D44B4B", fontWeight: 700, marginBottom: 6 }}
//                 >
//                   {booking?.service?.[0]?.category || "Unknown Service"}
//                 </p>
//                 <p style={{ fontWeight: 700, margin: 0 }}>
//                   {booking?.customer?.name || "Unknown Customer"}
//                 </p>

//                 <p
//                   style={{
//                     color: "#6c757d",
//                     fontSize: 13,
//                     margin: "6px 0",
//                     width: "900px",
//                   }}
//                 >
//                   <FaMapMarkerAlt className="me-1" /> {addressStr}
//                   <br />
//                   {booking?.address?.landMark && (
//                     <>
//                       <span
//                         style={{
//                           fontWeight: 600,
//                           color: "#363636ff",
//                           paddingLeft: "20px",
//                         }}
//                       >
//                         Landmark:{" "}
//                       </span>
//                       {booking.address.landMark}
//                     </>
//                   )}
//                 </p>

//                 <p style={{ color: "#6c757d", fontSize: 13, margin: 0 }}>
//                   <FaPhone className="me-1" />{" "}
//                   {booking?.customer?.phone || "N/A"}
//                 </p>
//               </div>

//               <div style={{ textAlign: "right" }}>
//                 <div style={{ fontSize: 14 }}>
//                   {bookingSlotDate
//                     ? new Date(bookingSlotDate).toLocaleDateString("en-GB")
//                     : "N/A"}
//                 </div>

//                 <div style={{ fontWeight: 700, marginBottom: 8 }}>
//                   {bookingSlotTime || "N/A"}
//                 </div>

//                 <div
//                   style={{ display: "flex", flexDirection: "column", gap: 8 }}
//                 >
//                   <button
//                     onClick={handleOpenMaps}
//                     className="btn btn-sm btn-danger"
//                     disabled={isCancelled}
//                     style={{ borderRadius: 8, padding: "6px 12px" }}
//                   >
//                     Directions
//                   </button>

//                   <button
//                     onClick={handleCall}
//                     className="btn btn-sm btn-outline-danger"
//                     style={{ borderRadius: 8, padding: "6px 12px" }}
//                     disabled={isCancelled}
//                   >
//                     Call
//                   </button>
//                 </div>
//               </div>
//             </div>
//           </div>

//           {/* Main columns */}
//           <div className="row">
//             <div className="col-md-7">
//               {/* Payment Details */}
//               <div className="card mb-3" style={{ borderRadius: 8 }}>
//                 <div className="card-body">
//                   <h6 className="fw-bold" style={{ fontSize: 14 }}>
//                     Payment Details
//                   </h6>

//                   {(() => {
//                     const d = booking?.bookingDetails || {};
//                     const total =
//                       d.finalTotal ??
//                       d.finalTotalAmount ??
//                       d.originalTotalAmount ??
//                       d.bookingAmount ??
//                       0;

//                     const paid = d.paidAmount ?? 0;
//                     const yet = total > 0 ? d.amountYetToPay : 0;
//                     const siteVisitCharges = d.siteVisitCharges ?? 0;
//                     const paymentMethod =
//                       d.paymentMethod || d.firstPayment?.method || "N/A";
//                     const paymentId =
//                       d.paymentLink?.providerRef || d.otp || "N/A";
//                     const refund = d.refundAmount ?? 0;

//                     const isHousePainting =
//                       booking?.serviceType === "house_painting";

//                     return (
//                       <>
//                         <p
//                           className="fw-semibold text-dark mb-1"
//                           style={{ fontSize: 14 }}
//                         >
//                           Payment Method: {paymentMethod}
//                         </p>

//                         <p style={{ fontSize: 12, marginBottom: 1 }}>
//                           <span className="text-muted">Total Amount:</span>{" "}
//                           <strong>
//                             ₹{asNum(total).toLocaleString("en-IN")}
//                           </strong>
//                         </p>

//                         <p style={{ fontSize: 12, marginBottom: 1 }}>
//                           <span className="text-muted">Amount Paid:</span>{" "}
//                           <strong>
//                             ₹{asNum(paid).toLocaleString("en-IN")}
//                           </strong>
//                         </p>

//                         <p style={{ fontSize: 12, marginBottom: 1 }}>
//                           <span className="text-muted">
//                             Amount Yet to Pay :
//                           </span>{" "}
//                           <strong>₹{asNum(yet).toLocaleString("en-IN")}</strong>
//                         </p>

//                         {isHousePainting && (
//                           <p style={{ fontSize: 12, marginBottom: "1%" }}>
//                             <span className="text-muted">
//                               Site Visit Charges:
//                             </span>{" "}
//                             <strong>
//                               ₹{asNum(siteVisitCharges).toLocaleString("en-IN")}
//                             </strong>
//                           </p>
//                         )}

//                         <p style={{ fontSize: 12 }}>
//                           <span className="text-muted">Payment ID:</span>{" "}
//                           <strong>{paymentId}</strong>
//                           {paymentId !== "N/A" && (
//                             <FaCopy
//                               className="ms-1 text-danger"
//                               style={{ cursor: "pointer" }}
//                               onClick={() =>
//                                 navigator.clipboard.writeText(paymentId)
//                               }
//                             />
//                           )}
//                         </p>
//                         <a href={paymentLinkUrl} target="__balnk">
//                           Open Payment link
//                         </a>

//                         {isCancelled && isrefundAmount && (
//                           <div
//                             style={{
//                               marginTop: 6,
//                               padding: "6px 10px",
//                               borderLeft: "4px solid #dc3545",
//                               backgroundColor: "#fdecea",
//                               borderRadius: 4,
//                             }}
//                           >
//                             <p style={{ fontSize: 12, marginBottom: 2 }}>
//                               <span className="fw-bold text-danger">
//                                 Refund Amount
//                               </span>
//                             </p>
//                             <p
//                               className="fw-bold text-dark mb-0"
//                               style={{ fontSize: 14 }}
//                             >
//                               ₹{asNum(refund).toLocaleString("en-IN")}
//                               <span
//                                 style={{
//                                   fontSize: 11,
//                                   marginLeft: 6,
//                                   color: "#6c757d",
//                                   fontWeight: 500,
//                                 }}
//                               >
//                                 (initiated)
//                               </span>
//                             </p>
//                           </div>
//                         )}

//                         {/* ✅ Pay via Cash */}
//                         {shouldShowPayViaCash && !isProjectCompleted && (
//                           <div
//                             style={{
//                               display: "flex",
//                               justifyContent: "flex-end",
//                               marginTop: 12,
//                             }}
//                           >
//                             <button
//                               onClick={() => {
//                                 try {
//                                   const info =
//                                     computeInstallmentCashDue(booking);
//                                   if (info?.canPay)
//                                     setCashPayment(
//                                       String(asNum(info.amountYetToPay)),
//                                     );
//                                   else setCashPayment("");
//                                   setCashPaymentPopup(true);
//                                 } catch (err) {
//                                   console.error(err);
//                                   setCashPaymentPopup(true);
//                                 }
//                               }}
//                               style={{
//                                 padding: "6px 16px",
//                                 fontSize: 13,
//                                 fontWeight: 600,
//                                 color: "#fff",
//                                 backgroundColor: "#000",
//                                 border: "1px solid #000",
//                                 borderRadius: 6,
//                                 cursor: "pointer",
//                                 boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
//                               }}
//                             >
//                               Pay via Cash
//                             </button>
//                           </div>
//                         )}
//                       </>
//                     );
//                   })()}

//                   {booking?.bookingDetails?.priceUpdateRequestedToAdmin && (
//                     <AmountChangeCard
//                       booking={booking?.bookingDetails}
//                       bookingId={booking?._id}
//                       fetchBooking={fetchBooking}
//                     />
//                   )}
//                 </div>
//               </div>

//               {/* Service Details */}
//               <div className="card p-3 mb-3" style={{ borderRadius: 8 }}>
//                 <h6 className="fw-bold mb-2" style={{ fontSize: 14 }}>
//                   {booking?.service?.[0]?.category === "Deep Cleaning"
//                     ? "Deep Cleaning Packages"
//                     : "Service Details"}
//                 </h6>

//                 {Array.isArray(booking?.service) &&
//                 booking.service.length > 0 ? (
//                   booking.service.map((s, index) => (
//                     <div
//                       key={index}
//                       className="d-flex justify-content-between border-bottom pb-2 mb-2"
//                       style={{ fontSize: 13 }}
//                     >
//                       <div>
//                         <p className="mb-1 fw-semibold">• {s.serviceName}</p>
//                         {s.subCategory && (
//                           <p
//                             className="text-muted mb-0"
//                             style={{ fontSize: 12 }}
//                           >
//                             {s.subCategory}
//                           </p>
//                         )}
//                       </div>

//                       {booking?.bookingDetails?.serviceType ===
//                         "deep_cleaning" && (
//                         <div className="fw-bold text-end">
//                           ₹{asNum(s.price ?? 0).toLocaleString("en-IN")}
//                         </div>
//                       )}
//                     </div>
//                   ))
//                 ) : (
//                   <p className="text-muted" style={{ fontSize: 12 }}>
//                     No services found
//                   </p>
//                 )}
//               </div>

//               {/* Form Details */}
//               <div className="card mb-3" style={{ borderRadius: 8 }}>
//                 <div className="card-body">
//                   <h6 className="fw-bold" style={{ fontSize: 14 }}>
//                     Form Details
//                   </h6>
//                   <p style={{ fontSize: 13, margin: "4px 0" }}>
//                     <span className="text-muted">Form Name:</span>{" "}
//                     <strong>{booking?.formName || "—"}</strong>
//                   </p>
//                   <p style={{ fontSize: 13, margin: 0 }}>
//                     <span className="text-muted">
//                       Form Filling Date &amp; Time:
//                     </span>{" "}
//                     <strong>
//                       {createdOn.d} : {createdOn.t}
//                     </strong>
//                   </p>
//                 </div>
//               </div>

//               {/* Actions */}
//               {!isProjectCompleted && (
//                 <div
//                   className="d-flex align-items-center gap-2"
//                   style={{ marginTop: 8 }}
//                 >
//                   {canChangeVendor && (
//                     <select
//                       className="form-select"
//                       style={{ width: 200, borderRadius: 8, fontSize: "12px" }}
//                       value={selectedVendor}
//                       onChange={handleVendorChange}
//                     >
//                       <option value="">Change Vendor</option>
//                       {vendorsLoading && (
//                         <option disabled>Loading vendors...</option>
//                       )}
//                       {vendorsError && <option disabled>{vendorsError}</option>}
//                       {vendors.map((v) => (
//                         <option key={v._id} value={v._id}>
//                           {v.vendor.vendorName}
//                         </option>
//                       ))}
//                     </select>
//                   )}

//                   {canReschedule && (
//                     <button
//                       className="btn btn-sm btn-secondary"
//                       style={{ borderRadius: 8, fontSize: "12px" }}
//                       onClick={() => setShowRescheduleModal(true)}
//                     >
//                       Reschedule
//                     </button>
//                   )}

//                   {!isCancelled && (
//                     <button
//                       className="btn btn-sm btn-secondary"
//                       style={{ borderRadius: 8, fontSize: "12px" }}
//                       onClick={() => setShowEditModal(true)}
//                     >
//                       Edit
//                     </button>
//                   )}

//                   {!isrefundAmount && (
//                     <button
//                       className="btn btn-sm btn-danger"
//                       style={{ borderRadius: 8, fontSize: "12px" }}
//                       onClick={() => setShowCancelPopup(true)}
//                     >
//                       Cancel Lead
//                     </button>
//                   )}
//                 </div>
//               )}
//             </div>

//             {/* Vendor Assign */}
//             <div className="col-md-5">
//               <div
//                 className="card"
//                 style={{
//                   borderRadius: 8,
//                   minHeight: 280,
//                   border: isTeamMismatch
//                     ? "2px solid #dc3545"
//                     : "1px solid #e0e0e0",
//                   boxShadow: isTeamMismatch
//                     ? "0 0 0 3px rgba(220,53,69,0.15)"
//                     : "none",
//                 }}
//               >
//                 <div className="card-body text-center">
//                   <h6
//                     className="fw-bold"
//                     style={{ fontSize: 14, textAlign: "left" }}
//                   >
//                     Vendor Assign
//                   </h6>

//                   <div
//                     style={{
//                       display: "flex",
//                       flexDirection: "column",
//                       alignItems: "center",
//                       paddingTop: 8,
//                     }}
//                   >
//                     <img
//                       src={
//                         assigned?.profileImage ||
//                         assigned?.vendor?.profileImage ||
//                         vendorImg
//                       }
//                       alt="Vendor"
//                       style={{
//                         width: 70,
//                         height: 70,
//                         borderRadius: "50%",
//                         objectFit: "cover",
//                       }}
//                     />
//                     <p style={{ fontSize: 13, fontWeight: 700, marginTop: 8 }}>
//                       {assigned?.name ||
//                         assigned?.vendor?.vendorName ||
//                         "Unassigned"}
//                     </p>
//                   </div>

//                   <div style={{ textAlign: "left", marginTop: 12 }}>
//                     <p className="mb-1" style={{ fontSize: 13 }}>
//                       <span className="text-muted">Vendor Received:</span>{" "}
//                       <strong>
//                         {booking?.createdDate
//                           ? new Date(booking.createdDate)
//                               .toLocaleString("en-GB", {
//                                 day: "2-digit",
//                                 month: "2-digit",
//                                 year: "numeric",
//                                 hour: "2-digit",
//                                 minute: "2-digit",
//                                 hour12: true,
//                               })
//                               .replace(",", "")
//                           : "N/A"}
//                       </strong>
//                     </p>
//                     <p className="mb-1" style={{ fontSize: 13 }}>
//                       <span className="text-muted">Vendor Responded:</span>{" "}
//                       <strong>
//                         {assigned?.acceptedDate
//                           ? new Date(assigned.acceptedDate)
//                               .toLocaleString("en-GB", {
//                                 day: "2-digit",
//                                 month: "2-digit",
//                                 year: "numeric",
//                                 hour: "2-digit",
//                                 minute: "2-digit",
//                                 hour12: true,
//                               })
//                               .replace(",", "")
//                           : "N/A"}
//                       </strong>
//                     </p>
//                   </div>

//                   {isTeamMismatch && (
//                     <div
//                       style={{
//                         background: "#fdecea",
//                         color: "#b02a37",
//                         border: "1px solid #f5c2c7",
//                         borderRadius: 6,
//                         padding: "8px 10px",
//                         fontSize: 12,
//                         fontWeight: 600,
//                         marginTop: 10,
//                         marginBottom: 8,
//                         textAlign: "left",
//                       }}
//                     >
//                       ⚠ Assigned vendor does not have enough team members for
//                       this job.
//                       <br />
//                       Please change the vendor to continue.
//                     </div>
//                   )}

//                   <div
//                     style={{
//                       marginTop: 10,
//                       padding: "8px 10px",
//                       borderRadius: 6,
//                       background: "#f8f9fa",
//                       border: "1px dashed #dee2e6",
//                     }}
//                   >
//                     <p style={{ fontSize: 12, marginBottom: 4 }}>
//                       <span className="text-muted">Required Team Members:</span>{" "}
//                       <strong>{maxRequiredTeamMembers}</strong>
//                     </p>

//                     <p style={{ fontSize: 12, marginBottom: 0 }}>
//                       <span className="text-muted">Vendor Team Available:</span>{" "}
//                       <strong
//                         style={{
//                           color:
//                             vendorTeamCount >= maxRequiredTeamMembers
//                               ? "#28a745"
//                               : "#dc3545",
//                         }}
//                       >
//                         {vendorTeamCount}
//                       </strong>
//                     </p>
//                   </div>

//                   <p />
//                 </div>
//               </div>
//             </div>
//           </div>

//           {/* Cash Payment Popup */}
//           {cashPaymentPopup && (
//             <div
//               className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
//               style={{ background: "rgba(0,0,0,0.4)", zIndex: 9999 }}
//             >
//               <div
//                 className="bg-white p-4 rounded shadow"
//                 style={{ width: "380px" }}
//               >
//                 <h6 className="fw-bold mb-2">Pay via Cash</h6>

//                 <div
//                   style={{
//                     background: "#f8f9fa",
//                     border: "1px solid #e9ecef",
//                     borderRadius: 8,
//                     padding: "10px 12px",
//                     marginBottom: 12,
//                   }}
//                 >
//                   <div
//                     style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}
//                   >
//                     {installmentInfo?.installmentLabel || "Payment"}
//                   </div>

//                   <div style={{ fontSize: 13, marginBottom: 4 }}>
//                     <span className="text-muted">Requested Amount:</span>{" "}
//                     <strong>
//                       ₹
//                       {asNum(installmentInfo?.requestedAmount).toLocaleString(
//                         "en-IN",
//                       )}
//                     </strong>
//                   </div>

//                   <div style={{ fontSize: 13 }}>
//                     <span className="text-muted">
//                       Amount Yet To Pay (This Installment):
//                     </span>{" "}
//                     <strong style={{ color: "#dc3545" }}>
//                       ₹{installmentDue.toLocaleString("en-IN")}
//                     </strong>
//                   </div>
//                 </div>

//                 {/* ✅ NEW: wait message + clamp input */}
//                 {installmentInfo?.canPay ? (
//                   <>
//                     <label className="form-label">
//                       Amount (Max: ₹{installmentDue.toLocaleString("en-IN")})
//                     </label>

//                     <input
//                       type="number"
//                       className="form-control mb-2"
//                       value={cashPayment}
//                       min={1}
//                       max={installmentDue}
//                       onChange={(e) => {
//                         try {
//                           if (e.target.value === "") {
//                             setCashPayment("");
//                             return;
//                           }
//                           const v = Number(e.target.value);
//                           const safe = !Number.isFinite(v)
//                             ? ""
//                             : Math.min(Math.max(v, 1), installmentDue);
//                           setCashPayment(String(safe));
//                         } catch (err) {
//                           console.error("cash input change error:", err);
//                         }
//                       }}
//                     />

//                     <small className="text-muted">
//                       You can pay partially, but not more than the remaining
//                       amount for this installment.
//                     </small>
//                   </>
//                 ) : (
//                   <div
//                     style={{
//                       marginTop: 8,
//                       padding: "10px 12px",
//                       borderRadius: 8,
//                       background: "#fff3cd",
//                       border: "1px solid #ffe69c",
//                       color: "#856404",
//                       fontSize: 13,
//                       fontWeight: 600,
//                     }}
//                   >
//                     {installmentInfo?.message || "Wait for payment request."}
//                   </div>
//                 )}

//                 <div className="d-flex justify-content-end gap-2 mt-3">
//                   <button
//                     className="btn btn-sm btn-secondary"
//                     onClick={() => {
//                       setCashPaymentPopup(false);
//                       setCashPayment("");
//                     }}
//                   >
//                     Close
//                   </button>

//                   <button
//                     className="btn btn-danger btn-sm"
//                     onClick={handleCashPayment}
//                     disabled={!installmentInfo?.canPay || !(installmentDue > 0)}
//                   >
//                     Submit
//                   </button>
//                 </div>
//               </div>
//             </div>
//           )}

//           {/* Cancel Popup */}
//           {showCancelPopup && (
//             <div
//               className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
//               style={{ background: "rgba(0,0,0,0.4)", zIndex: 9999 }}
//             >
//               <div
//                 className="bg-white p-4 rounded shadow"
//                 style={{ width: "350px" }}
//               >
//                 <h6 className="fw-bold mb-3">Cancel Lead</h6>

//                 <p>Amount to refund : {paidAmount}</p>
//                 <label className="form-label">Refund Amount</label>
//                 <input
//                   type="number"
//                   className="form-control mb-3"
//                   placeholder="Enter Refund Amount"
//                   value={refundAmount}
//                   max={paidAmount}
//                   min={0}
//                   onChange={(e) => {
//                     try {
//                       const value = Number(e.target.value);
//                       if (value <= paidAmount) setRefundAmount(value);
//                     } catch (err) {
//                       console.error(err);
//                     }
//                   }}
//                 />

//                 <div className="d-flex justify-content-end gap-2">
//                   <button
//                     className="btn btn-sm btn-secondary"
//                     onClick={() => setShowCancelPopup(false)}
//                   >
//                     Close
//                   </button>

//                   <button
//                     className="btn btn-danger btn-sm"
//                     onClick={handleCancelBooking}
//                   >
//                     Save & Cancel Booking
//                   </button>
//                 </div>
//               </div>
//             </div>
//           )}

//           {/* Edit Modal */}
//           {showEditModal && booking && (
//             <EditLeadModal
//               show={showEditModal}
//               onClose={() => setShowEditModal(false)}
//               booking={booking}
//               onUpdated={(updatedBooking) => {
//                 setBooking((prev) => ({ ...prev, ...(updatedBooking || {}) }));
//               }}
//               title="Edit Lead"
//             />
//           )}

//           {/* Reschedule Modal */}
//           {showRescheduleModal && booking && (
//             <RescheduleTimePickerModal
//               booking={booking}
//               onClose={() => setShowRescheduleModal(false)}
//               onRescheduled={async (sel) => {
//                 try {
//                   setBooking((prev) => ({
//                     ...prev,
//                     selectedSlot: {
//                       ...(prev?.selectedSlot || {}),
//                       slotDate: sel.slotDate,
//                       slotTime: sel.slotTime,
//                     },
//                   }));
//                   await fetchBooking();
//                 } catch (err) {
//                   console.error("Post-reschedule refresh error:", err);
//                 }
//               }}
//             />
//           )}
//         </div>
//       </div>
//     </div>
//   );
// };

// export default OngoingLeadDetails;
