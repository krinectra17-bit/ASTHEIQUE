export interface ShiprocketCredentials {
  email?: string;
  password?: string;
  baseUrl?: string;
}

export interface ServiceabilityResult {
  serviceable: boolean;
  pincode: string;
  city: string;
  state: string;
  estimatedDays: string;
  estimatedDate: string;
  codAvailable: boolean;
  selectedCourierId?: number;
  selectedCourierName?: string;
  shippingRate: number;
  codCharges?: number;
  couriers: Array<{
    courierCompanyId: number;
    courierName: string;
    rate: number;
    codCharges: number;
    estimatedDays: number;
    cod: boolean;
  }>;
  error?: string;
}

export interface CreateShipmentParams {
  orderId: string;
  orderNumber: string;
  orderDate: string;
  pickupLocation?: string;
  billingAddress: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
  };
  shippingAddress: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
  };
  orderItems: {
    name: string;
    sku: string;
    units: number;
    sellingPrice: number;
    discount?: number;
    tax?: number;
  }[];
  paymentMethod: 'COD' | 'Prepaid';
  subtotal: number;
  total: number;
  length?: number;
  breadth?: number;
  height?: number;
  weightInKg?: number;
  preferredCourierId?: number;
}

export interface ShipmentResult {
  shiprocketOrderId: string;
  shipmentId: string;
  orderId: string;
  awbCode: string;
  courierName: string;
  status: string;
  pickupStatus: string;
  pickupTokenNumber?: string;
  pickupScheduledDate?: string;
  pickupError?: string;
  labelUrl?: string;
  manifestUrl?: string;
  trackingUrl: string;
  rawResponse?: any;
}

export interface TrackingScan {
  date: string;
  status: string;
  activity: string;
  location: string;
}

export interface TrackingResult {
  awbCode: string;
  courierName: string;
  currentStatus: string;
  deliveredDate?: string;
  expectedDate?: string;
  scans: TrackingScan[];
}

// In-memory token cache (Shiprocket JWT tokens typically remain valid up to 10 days)
let cachedToken: string | null = null;
let tokenExpiresAt: number = 0;

const DEFAULT_BASE_URL = 'https://apiv2.shiprocket.in/v1/external';

export function isShiprocketConfigured(): boolean {
  const email = process.env.SHIPROCKET_EMAIL?.trim();
  const password = process.env.SHIPROCKET_PASSWORD?.trim();
  return Boolean(
    email &&
      password &&
      !email.includes('your_') &&
      !password.includes('your_')
  );
}

/**
 * Safety guard preventing live courier dispatches from ever running inside test suites or safe preview runs.
 */
export function isShiprocketBookingBlockedForTesting(): boolean {
  return (
    process.env.SHIPROCKET_TEST_SAFE_MODE === 'true' ||
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.VITEST) ||
    Boolean(process.env.JEST_WORKER_ID)
  );
}

export function getShiprocketPickupConfig(): {
  pickupLocation: string;
  pickupPincode: string;
} {
  return {
    pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION?.trim() || 'Primary Studio Hub',
    pickupPincode: process.env.SHIPROCKET_PICKUP_PINCODE?.trim() || '110020',
  };
}

export function invalidateShiprocketTokenCache(): void {
  cachedToken = null;
  tokenExpiresAt = 0;
}

/**
 * Retrieves and caches a valid Shiprocket JWT authentication token.
 * Automatically renews before expiration. Never exposes credentials to client.
 */
export async function getShiprocketToken(forceRefresh = false): Promise<string> {
  const email = process.env.SHIPROCKET_EMAIL?.trim();
  const password = process.env.SHIPROCKET_PASSWORD?.trim();
  const baseUrl = process.env.SHIPROCKET_BASE_URL?.trim() || DEFAULT_BASE_URL;

  if (!email || !password || email.includes('your_') || password.includes('your_')) {
    throw new Error(
      'Shiprocket credentials are not configured on the server (SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD).'
    );
  }

  if (!forceRefresh && cachedToken && Date.now() < tokenExpiresAt - 3600000) {
    return cachedToken;
  }

  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Shiprocket authentication failed (${res.status}): ${errText || 'Check credentials'}`
    );
  }

  const data = await res.json();
  if (!data?.token) {
    throw new Error('Shiprocket authentication succeeded without returning a JWT token.');
  }

  const token = String(data.token);
  cachedToken = token;
  // Renew automatically prior to 10-day window (230h TTL cache)
  tokenExpiresAt = Date.now() + 9 * 86400000;
  return token;
}

async function shiprocketFetch(
  path: string,
  options: RequestInit = {},
  retryOnAuth = true
): Promise<Response> {
  const baseUrl = process.env.SHIPROCKET_BASE_URL?.trim() || DEFAULT_BASE_URL;
  const token = await getShiprocketToken(false);

  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401 && retryOnAuth) {
    invalidateShiprocketTokenCache();
    const freshToken = await getShiprocketToken(true);
    return fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        Authorization: `Bearer ${freshToken}`,
      },
    });
  }

  return res;
}

/**
 * Checks live courier serviceability, COD eligibility, and live Shiprocket shipping rates.
 * Throws cleanly when Shiprocket API fails or credentials are missing — NEVER returns fake rates.
 */
export async function checkLiveCourierServiceability(params: {
  deliveryPincode: string;
  weightInKg: number;
  isCod: boolean;
  lengthCm?: number;
  breadthCm?: number;
  heightCm?: number;
}): Promise<ServiceabilityResult> {
  const cleanPincode = params.deliveryPincode.trim();
  if (!/^[1-9][0-9]{5}$/.test(cleanPincode)) {
    throw new Error('Please enter a valid 6-digit Indian delivery PIN code.');
  }

  const { pickupPincode } = getShiprocketPickupConfig();
  const safeWeight = Math.max(0.5, Math.round(params.weightInKg * 100) / 100);

  const query = new URLSearchParams({
    pickup_postcode: pickupPincode,
    delivery_postcode: cleanPincode,
    weight: String(safeWeight),
    cod: params.isCod ? '1' : '0',
  });
  if (params.lengthCm) query.set('length', String(Math.max(1, Math.round(params.lengthCm))));
  if (params.breadthCm) query.set('breadth', String(Math.max(1, Math.round(params.breadthCm))));
  if (params.heightCm) query.set('height', String(Math.max(1, Math.round(params.heightCm))));

  const res = await shiprocketFetch(`/courier/serviceability/?${query.toString()}`, {
    method: 'GET',
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(
      `Shiprocket rate serviceability failed (${res.status}): ${errBody || 'API unreachable'}`
    );
  }

  const data = await res.json();
  const rawCouriers: any[] = data?.data?.available_courier_companies || [];

  const eligibleCouriers = rawCouriers
    .filter((c) => !params.isCod || Number(c.cod) === 1)
    .map((c) => ({
      courierCompanyId: Number(c.courier_company_id),
      courierName: String(c.courier_name || 'Courier Partner'),
      rate: Number(c.rate ?? c.freight_charge ?? 0),
      codCharges: Number(c.cod_charges ?? 0),
      estimatedDays: Number(c.estimated_delivery_days || 4),
      cod: Number(c.cod) === 1,
    }))
    .filter((c) => Number.isFinite(c.rate) && c.rate >= 0);

  if (eligibleCouriers.length === 0) {
    return {
      serviceable: false,
      pincode: cleanPincode,
      city: '',
      state: '',
      estimatedDays: '',
      estimatedDate: '',
      codAvailable: false,
      shippingRate: 0,
      couriers: [],
      error: params.isCod
        ? `Cash on Delivery is unavailable for PIN code ${cleanPincode}. Please try prepaid checkout or another pincode.`
        : `Delivery is currently unavailable to PIN code ${cleanPincode}.`,
    };
  }

  // Automatic optimal courier selection: Shiprocket recommended ID first, else lowest freight rate
  const recommendedId = Number(data?.data?.recommended_courier_company_id || 0);
  const sorted = [...eligibleCouriers].sort((a, b) => a.rate - b.rate);
  const chosen =
    eligibleCouriers.find((c) => c.courierCompanyId === recommendedId) || sorted[0];

  const firstRaw = rawCouriers[0] || {};
  const estDays = Math.max(1, chosen.estimatedDays);
  const estDate = new Date(Date.now() + estDays * 86400000).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return {
    serviceable: true,
    pincode: cleanPincode,
    city: String(firstRaw.city || 'Serviceable Hub'),
    state: String(firstRaw.state || 'India'),
    estimatedDays: `${estDays} business day${estDays > 1 ? 's' : ''}`,
    estimatedDate: estDate,
    codAvailable: chosen.cod,
    selectedCourierId: chosen.courierCompanyId,
    selectedCourierName: chosen.courierName,
    shippingRate: Math.round(chosen.rate),
    codCharges: Math.round(chosen.codCharges),
    couriers: sorted.slice(0, 6),
  };
}

/**
 * Backward-compatible pincode serviceability helper built directly on live Shiprocket API.
 */
export async function checkPincodeServiceability(
  deliveryPincode: string,
  _pickupPincode?: string
): Promise<ServiceabilityResult> {
  return checkLiveCourierServiceability({
    deliveryPincode,
    weightInKg: 0.5,
    isCod: true,
  });
}

/**
 * Creates a Shiprocket order, selects/assigns AWB, schedules pickup, and fetches shipping label.
 * Fails closed without generating synthetic AWBs; blocked automatically in test-safe mode.
 */
export async function createShipment(
  params: CreateShipmentParams
): Promise<ShipmentResult> {
  if (isShiprocketBookingBlockedForTesting()) {
    throw new Error(
      'Real Shiprocket courier booking is disabled in automated test / safe mode (SHIPROCKET_TEST_SAFE_MODE).'
    );
  }

  const { pickupLocation } = getShiprocketPickupConfig();
  const orderPayload = {
    order_id: params.orderNumber,
    order_date: params.orderDate.slice(0, 19).replace('T', ' '),
    pickup_location: params.pickupLocation || pickupLocation,
    billing_customer_name: params.billingAddress.fullName,
    billing_last_name: '',
    billing_address: params.billingAddress.address,
    billing_city: params.billingAddress.city,
    billing_pincode: params.billingAddress.pincode,
    billing_state: params.billingAddress.state,
    billing_country: 'India',
    billing_email: params.billingAddress.email,
    billing_phone: params.billingAddress.phone,
    shipping_is_billing: false,
    shipping_customer_name: params.shippingAddress.fullName,
    shipping_address: params.shippingAddress.address,
    shipping_city: params.shippingAddress.city,
    shipping_pincode: params.shippingAddress.pincode,
    shipping_state: params.shippingAddress.state,
    shipping_country: 'India',
    shipping_email: params.shippingAddress.email,
    shipping_phone: params.shippingAddress.phone,
    order_items: params.orderItems.map((item) => ({
      name: item.name,
      sku: item.sku,
      units: item.units,
      selling_price: item.sellingPrice,
      discount: item.discount || 0,
      tax: item.tax || 0,
    })),
    payment_method: params.paymentMethod,
    sub_total: params.subtotal,
    length: Math.max(1, params.length || 15),
    breadth: Math.max(1, params.breadth || 12),
    height: Math.max(1, params.height || 10),
    weight: Math.max(0.5, params.weightInKg || 0.5),
  };

  // 1. Create order in Shiprocket
  const orderRes = await shiprocketFetch('/orders/create/adhoc', {
    method: 'POST',
    body: JSON.stringify(orderPayload),
  });

  const orderData = await orderRes.json().catch(() => ({}));
  if (!orderRes.ok || !orderData?.shipment_id) {
    throw new Error(
      `Shiprocket order creation failed (${orderRes.status}): ${
        orderData?.message || JSON.stringify(orderData?.errors || orderData)
      }`
    );
  }

  const shiprocketOrderId = String(orderData.order_id || '');
  const shipmentId = String(orderData.shipment_id);

  // 2. Assign AWB (with optional automatic preferred courier)
  const awbBody: Record<string, any> = { shipment_id: Number(shipmentId) };
  if (params.preferredCourierId) {
    awbBody.courier_id = params.preferredCourierId;
  }

  const awbRes = await shiprocketFetch('/courier/assign/awb', {
    method: 'POST',
    body: JSON.stringify(awbBody),
  });
  const awbData = await awbRes.json().catch(() => ({}));
  const awbCode = awbData?.response?.data?.awb_code;
  const courierName = awbData?.response?.data?.courier_name;

  if (!awbRes.ok || !awbCode) {
    throw new Error(
      `Shiprocket AWB assignment failed for shipment ${shipmentId}: ${
        awbData?.message || awbData?.response?.data?.message || 'No AWB returned'
      }`
    );
  }

  // 3. Schedule Pickup (best-effort tracked with explicit pickupStatus & pickupError)
  let pickupStatus = 'PENDING';
  let pickupTokenNumber: string | undefined;
  let pickupScheduledDate: string | undefined;
  let pickupError: string | undefined;

  try {
    const pickupRes = await shiprocketFetch('/courier/generate/pickup', {
      method: 'POST',
      body: JSON.stringify({ shipment_id: [Number(shipmentId)] }),
    });
    const pickupData = await pickupRes.json().catch(() => ({}));
    if (pickupRes.ok && (pickupData?.pickup_status === 1 || pickupData?.response?.pickup_token_number)) {
      pickupStatus = 'SCHEDULED';
      pickupTokenNumber = pickupData?.response?.pickup_token_number
        ? String(pickupData.response.pickup_token_number)
        : undefined;
      pickupScheduledDate = pickupData?.response?.pickup_scheduled_date || new Date().toISOString();
    } else {
      pickupStatus = 'FAILED';
      pickupError = pickupData?.message || 'Pickup scheduling returned non-success status';
    }
  } catch (err: any) {
    pickupStatus = 'FAILED';
    pickupError = err?.message || 'Pickup request failed';
  }

  // 4. Generate Shipping Label (optional URL if supported by courier)
  let labelUrl: string | undefined;
  try {
    const labelRes = await shiprocketFetch('/courier/generate/label', {
      method: 'POST',
      body: JSON.stringify({ shipment_id: [Number(shipmentId)] }),
    });
    const labelData = await labelRes.json().catch(() => ({}));
    if (labelRes.ok && labelData?.label_url) {
      labelUrl = String(labelData.label_url);
    }
  } catch {
    // Label can be regenerated later from Admin panel
  }

  return {
    shiprocketOrderId,
    shipmentId,
    orderId: params.orderId,
    awbCode: String(awbCode),
    courierName: String(courierName || 'Shiprocket Courier'),
    status: 'AWB_ASSIGNED',
    pickupStatus,
    pickupTokenNumber,
    pickupScheduledDate,
    pickupError,
    labelUrl,
    trackingUrl: `https://shiprocket.co/tracking/${awbCode}`,
    rawResponse: { orderData, awbData },
  };
}

/**
 * Queries real-time Shiprocket tracking progression for an AWB code.
 * Throws cleanly if API unavailable or credentials missing — NEVER fabricates scans.
 */
export async function trackShipment(awbCode: string): Promise<TrackingResult> {
  if (!awbCode) {
    throw new Error('AWB tracking number is required.');
  }

  const res = await shiprocketFetch(`/courier/track/awb/${encodeURIComponent(awbCode)}`, {
    method: 'GET',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Unable to fetch live Shiprocket tracking (${res.status}): ${errText || 'API error'}`
    );
  }

  const data = await res.json();
  const trackingData = data?.tracking_data;
  if (!trackingData) {
    throw new Error(`No tracking records available yet for AWB ${awbCode}.`);
  }

  return {
    awbCode,
    courierName: trackingData.courier_name || 'Shiprocket Courier',
    currentStatus: trackingData.current_status || 'In Transit',
    expectedDate: trackingData.expected_date || trackingData.etd,
    deliveredDate: trackingData.delivered_date,
    scans: (trackingData.shipment_track_activities || []).map((s: any) => ({
      date: s.date,
      status: s.status,
      activity: s.activity,
      location: s.location,
    })),
  };
}
