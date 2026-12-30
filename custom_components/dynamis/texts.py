"""The texts of the calculated sensors, in English and Dutch.

A state is the same for every user, so Home Assistant cannot translate a text
with a time or a number in it. The language is thus a setting of Dynamis.

This file does not import Home Assistant, so the tests can run without it.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta

ENGLISH = "en"
DUTCH = "nl"

# The highest charge in % and the text. The first match counts.
CHARGE_LIMITS = ((5, "offline"), (7, "shutdown"), (10, "critical"), (15, "low"))

TEXTS = {
    ENGLISH: {
        "rest": "N/A",
        "charged": "Fully charged",
        "today": ("Tonight", "This morning", "This afternoon", "This evening", "Tonight"),
        "tomorrow": ("Tonight", "Tomorrow morning", "Tomorrow afternoon", "Tomorrow evening", "Tomorrow night"),
        "at": "{part} at {time}",
        "hour": ("hour", "hours"),
        "minute": ("minute", "minutes"),
        "weekdays": ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"),
        "months": ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"),
        "date": "{weekday} {month} {day:02d}, {year}",
        "decimal": ".",
        "offline": "Battery Offline",
        "shutdown": "Shutdown Imminent",
        "critical": "Critical Energy",
        "low": "Low Energy",
        "reserve": "Backup Reserve",
        "full": "Fully Charged",
    },
    DUTCH: {
        "rest": "N.v.t.",
        "charged": "Volledig geladen",
        "today": ("Vannacht", "Vanmorgen", "Vanmiddag", "Vanavond", "Vanavond"),
        "tomorrow": ("Vannacht", "Morgenochtend", "Morgenmiddag", "Morgenavond", "Morgenavond"),
        "at": "{part} om {time}",
        "hour": ("uur", "uur"),
        "minute": ("minuut", "minuten"),
        "weekdays": ("Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag"),
        "months": ("jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"),
        "date": "{weekday} {day} {month} {year}",
        "decimal": ",",
        "offline": "Accu offline",
        "shutdown": "Schakelt bijna uit",
        "critical": "Kritiek laag",
        "low": "Bijna leeg",
        "reserve": "Noodreserve",
        "full": "Volledig geladen",
    },
}


class Texts:
    """The texts in one language."""

    def __init__(self, language: str) -> None:
        """Choose the language, such as "nl" or "nl-BE". Every other language gets English."""
        self.language = DUTCH if language.lower().split("-")[0] == DUTCH else ENGLISH
        self._texts = TEXTS[self.language]

    def get(self, name: str) -> str:
        """Return a text without a value in it."""
        return str(self._texts[name])

    def moment(self, end: datetime, now: datetime) -> str:
        """Return a moment, such as "This afternoon at 15:00". Both times are in the time zone of the user."""
        clock = f"{end:%H:%M}"
        days = (end.date() - now.date()).days
        if days in (0, 1):
            # Night, morning, afternoon, evening, and late evening.
            part = sum(end.hour >= start for start in (6, 12, 18, 22))
            return self.get("at").format(part=self._texts["today" if days == 0 else "tomorrow"][part], time=clock)
        if 0 <= days < 7:
            return f"{self._texts['weekdays'][end.weekday()]} {clock}"
        return f"{end:%Y-%m-%d} {clock}"

    def duration(self, minutes: int) -> str:
        """Return a number of minutes in words, such as "3 hours 1 minute"."""
        hours, rest = divmod(minutes, 60)
        parts = [(hours, "hour")] if hours else []
        return " ".join(f"{count} {self._texts[unit][count != 1]}" for count, unit in [*parts, (rest, "minute")])

    def day(self, day: date) -> str:
        """Return a date, such as "Mon Jul 27, 2048"."""
        weekday = self._texts["weekdays"][day.weekday()]
        weekday = weekday[:2].lower() if self.language == DUTCH else weekday[:3]
        month = self._texts["months"][day.month - 1]
        return self.get("date").format(weekday=weekday, month=month, day=day.day, year=day.year)

    def energy(self, kwh: float) -> str:
        """Return an energy, such as "2.44 kWh"."""
        return f"{kwh:.2f} kWh".replace(".", self.get("decimal"))

    def charge(self, soc: float, reserve: float) -> str | None:
        """Return what is wrong with the charge, or that the battery is full. None is a usual charge."""
        for limit, name in CHARGE_LIMITS:
            if soc <= limit:
                return self.get(name)
        if soc <= reserve:
            return self.get("reserve")
        return self.get("full") if soc >= 100 else None


def in_days(now: datetime, days: int) -> date:
    """Return the day that is a number of days after today."""
    return now.date() + timedelta(days=days)
