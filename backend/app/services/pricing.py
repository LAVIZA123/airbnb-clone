from app.schemas.booking import PriceBreakdownOut

SERVICE_FEE_RATE = 0.14
TAX_RATE = 0.10


def cents_to_dollars(cents: int) -> float:
    return round(cents / 100.0, 2)


def calculate_price_breakdown(
    nightly_price_cents: int,
    cleaning_fee_cents: int,
    nights: int,
) -> PriceBreakdownOut:
    """
    Authoritative backend price calculation in integer cents.
    Never trusts client-submitted totals.
    """
    safe_nights = max(1, int(nights))
    subtotal_cents = nightly_price_cents * safe_nights
    service_fee_cents = round(subtotal_cents * SERVICE_FEE_RATE)
    tax_cents = round((subtotal_cents + cleaning_fee_cents) * TAX_RATE)
    total_cents = subtotal_cents + cleaning_fee_cents + service_fee_cents + tax_cents
    pay_now_cents = round(total_cents * 0.35)
    pay_later_cents = total_cents - pay_now_cents

    return PriceBreakdownOut(
        nightlyPriceCents=nightly_price_cents,
        nightlyPrice=cents_to_dollars(nightly_price_cents),
        nights=safe_nights,
        subtotalCents=subtotal_cents,
        subtotal=cents_to_dollars(subtotal_cents),
        cleaningFeeCents=cleaning_fee_cents,
        cleaningFee=cents_to_dollars(cleaning_fee_cents),
        serviceFeeCents=service_fee_cents,
        serviceFee=cents_to_dollars(service_fee_cents),
        taxCents=tax_cents,
        tax=cents_to_dollars(tax_cents),
        totalCents=total_cents,
        total=cents_to_dollars(total_cents),
        payNowCents=pay_now_cents,
        payNow=cents_to_dollars(pay_now_cents),
        payLaterCents=pay_later_cents,
        payLater=cents_to_dollars(pay_later_cents),
    )
