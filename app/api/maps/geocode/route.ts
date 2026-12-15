import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface AddressComponentV4 {
  longText?: string;
  shortText?: string;
  types?: string[];
}

interface GeocodeResultV4 {
  placeId?: string;
  formattedAddress?: string;
  location?: {
    latitude?: number;
    longitude?: number;
  };
  addressComponents?: AddressComponentV4[];
}

function getMapsApiKey(): string {
  return (
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
}

function extractAreaDetails(components: AddressComponentV4[] = []): {
  barangay: string;
  city: string;
} {
  let barangay = '';
  let city = '';

  for (const comp of components) {
    const types = comp.types || [];
    const name = comp.longText || comp.shortText || '';
    if (!name) continue;

    if (
      !barangay &&
      (types.includes('sublocality_level_2') ||
        types.includes('sublocality_level_1') ||
        types.includes('sublocality') ||
        types.includes('neighborhood'))
    ) {
      barangay = name;
    }

    if (
      !city &&
      (types.includes('locality') || types.includes('administrative_area_level_2'))
    ) {
      city = name;
    }
  }

  return { barangay, city };
}

export async function GET(req: NextRequest) {
  const apiKey = getMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'MAPS_NOT_CONFIGURED', message: 'Google Maps API key is not configured.' },
      { status: 503 },
    );
  }

  const { searchParams } = req.nextUrl;
  const latRaw = searchParams.get('lat');
  const lngRaw = searchParams.get('lng');
  const addressRaw = searchParams.get('address')?.trim();

  let targetUrl: URL;

  if (latRaw !== null && lngRaw !== null) {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return NextResponse.json({ error: 'INVALID_COORDS', message: 'Invalid latitude or longitude.' }, { status: 400 });
    }
    targetUrl = new URL('https://geocode.googleapis.com/v4/geocode/location');
    targetUrl.searchParams.set('location.latitude', String(lat));
    targetUrl.searchParams.set('location.longitude', String(lng));
    targetUrl.searchParams.set('languageCode', 'en');
  } else if (addressRaw && addressRaw.length >= 2) {
    targetUrl = new URL('https://geocode.googleapis.com/v4/geocode/address');
    targetUrl.searchParams.set('addressQuery', addressRaw.slice(0, 240));
    targetUrl.searchParams.set('languageCode', 'en');
    targetUrl.searchParams.set('regionCode', 'PH');
  } else {
    return NextResponse.json(
      { error: 'MISSING_PARAMS', message: 'Provide lat & lng or an address query.' },
      { status: 400 },
    );
  }

  try {
    const upstream = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'results.placeId,results.formattedAddress,results.addressComponents,results.location',
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      cache: 'no-store',
    });

    const data = (await upstream.json().catch(() => ({}))) as {
      results?: GeocodeResultV4[];
      error?: { code?: number; status?: string; message?: string };
    };

    const statusStr = data?.error?.status || '';
    if (
      upstream.status === 429 ||
      statusStr === 'RESOURCE_EXHAUSTED' ||
      statusStr === 'OVER_QUERY_LIMIT'
    ) {
      return NextResponse.json(
        {
          error: 'QUOTA_EXCEEDED',
          status: 'RESOURCE_EXHAUSTED',
          message: 'Google Maps geocoding quota exceeded for the current key.',
        },
        { status: 429 },
      );
    }

    if (!upstream.ok) {
      return NextResponse.json(
        {
          error: statusStr || 'GEOCODE_FAILED',
          message: data?.error?.message || 'Unable to resolve location details.',
        },
        { status: upstream.status },
      );
    }

    const first = data.results?.[0];
    if (!first) {
      return NextResponse.json({
        found: false,
        formattedAddress: '',
        barangay: '',
        city: '',
        placeId: '',
        lat: latRaw !== null ? Number(latRaw) : null,
        lng: lngRaw !== null ? Number(lngRaw) : null,
      });
    }

    const { barangay, city } = extractAreaDetails(first.addressComponents);

    return NextResponse.json({
      found: true,
      formattedAddress: first.formattedAddress || '',
      barangay,
      city,
      placeId: first.placeId || '',
      lat:
        typeof first.location?.latitude === 'number'
          ? first.location.latitude
          : latRaw !== null
            ? Number(latRaw)
            : null,
      lng:
        typeof first.location?.longitude === 'number'
          ? first.location.longitude
          : lngRaw !== null
            ? Number(lngRaw)
            : null,
    });
  } catch {
    return NextResponse.json(
      { error: 'UPSTREAM_ERROR', message: 'Failed to reach Google Maps Geocoding service.' },
      { status: 502 },
    );
  }
}
