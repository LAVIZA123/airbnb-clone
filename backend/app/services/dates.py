from datetime import date, datetime, timedelta, timezone


def get_today_utc() -> str:
    return datetime.now(timezone.utc).date().isoformat()


def is_valid_iso_date(value: str) -> bool:
    if not value or len(value) != 10:
        return False
    try:
        date.fromisoformat(value)
        return True
    except ValueError:
        return False


def parse_iso_date(value: str) -> date:
    if not is_valid_iso_date(value):
        raise ValueError(f"Invalid ISO date: {value}")
    return date.fromisoformat(value)


def add_days_utc(days: int, base_date: str | None = None) -> str:
    base = parse_iso_date(base_date) if base_date else datetime.now(timezone.utc).date()
    return (base + timedelta(days=days)).isoformat()


def diff_nights(check_in: str, check_out: str) -> int:
    start = parse_iso_date(check_in)
    end = parse_iso_date(check_out)
    return (end - start).days


def dates_overlap(start_a: str, end_a: str, start_b: str, end_b: str) -> bool:
    return start_a < end_b and end_a > start_b
