(function (root) {
  'use strict';

  function mount(host, item, getItems, changed, openDay) {
    const { el, button } = BoardUI;
    const { dateKey, parseDate, counts } = BoardPlanner;
    const input = el('input');
    input.hidden = true;
    host.append(input);
    let totals = counts(getItems());

    function rememberMonth(dates, value, calendar) {
      const month = String(calendar.currentYear).padStart(4, '0') + '-' +
        String(calendar.currentMonth + 1).padStart(2, '0');
      if (item.month !== month) {
        item.month = month;
        changed();
      }
    }

    const calendar = flatpickr(input, {
      locale: { ...flatpickr.l10ns.ru, monthAriaLabel: 'Месяц', scrollTitle: '', toggleTitle: '', rangeSeparator: ', ' },
      inline: true,
      appendTo: host,
      disableMobile: true,
      animate: false,
      monthSelectorType: 'dropdown',
      minDate: parseDate('0001-01-01'),
      maxDate: parseDate('9999-12-31'),
      prevArrow: BoardIcons.create('left').outerHTML,
      nextArrow: BoardIcons.create('right').outerHTML,
      onMonthChange: rememberMonth,
      onYearChange: rememberMonth,
      onChange(dates) {
        if (dates.length) {
          const date = dateKey(dates[0]);
          queueMicrotask(() => openDay(date, item));
        }
      },
      onDayCreate(dates, value, instance, day) {
        const date = dateKey(day.dateObj);
        const total = totals.get(date) || 0;
        day.dataset.date = date;
        day.setAttribute('aria-label', day.dateObj.toLocaleDateString('ru-RU') + ', дел: ' + total);
        if (date === dateKey()) {
          day.setAttribute('aria-current', 'date');
        }
        if (total) {
          const badge = el('span', 'calendar-count', String(total));
          badge.setAttribute('aria-hidden', 'true');
          day.append(badge);
        }
      },
    });
    calendar.calendarContainer.classList.add('board-calendar');
    calendar.calendarContainer.setAttribute('aria-label', 'Календарь дел');
    calendar.jumpToDate(parseDate(item.month + '-01'));

    for (const [control, offset, label] of [
      [calendar.prevMonthNav, -1, 'Предыдущий месяц'],
      [calendar.nextMonthNav, 1, 'Следующий месяц'],
    ]) {
      control.tabIndex = 0;
      control.setAttribute('role', 'button');
      control.setAttribute('aria-label', label);
      control.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          calendar.changeMonth(offset);
        }
      });
    }

    const today = button('Сегодня', 'Перейти к текущему месяцу', () => {
      calendar.jumpToDate(new Date(), true);
    });
    today.className = 'calendar-today';
    host.append(today);

    return {
      refresh() {
        totals = counts(getItems());
        calendar.redraw();
      },
      destroy() {
        calendar.destroy();
      },
    };
  }

  root.BoardCalendar = { mount };
})(window);
