var loc = window._locale || 'en';

if (typeof window._messages !== 'undefined' && loc !== 'en') {
    if (typeof window._messages[loc] === 'undefined') {
        loc = loc.split('-')[0];
    }

    if (typeof window._messages[loc] !== 'undefined') {
        var localizedTitle = window._messages[loc]['general.' + 'Imagine, Program, Share'.toLowerCase()] || '';

        if (localizedTitle.length > 0) {
            document.title = 'Scratch - ' + localizedTitle;
        }
    }
}
