/**
 * Ecom Dynamic Gallery — thumbnail swap, custom scrollbar, drag/swipe,
 * roving-tabindex keyboard nav, and a full-screen lightbox viewer.
 * Pure vanilla JS, no dependencies.
 */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        var galleries = document.querySelectorAll('.tg-gallery');
        var reduceMotionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
        function prefersReducedMotion() {
            return !!(reduceMotionMQ && reduceMotionMQ.matches);
        }

        galleries.forEach(function (gallery) {
            var mainImg    = gallery.querySelector('#tg-main-img');
            var mainWrap   = gallery.querySelector('.tg-main-image');
            var thumbs     = gallery.querySelectorAll('.tg-thumb');
            var scroller   = gallery.querySelector('.tg-thumbnails');
            var thumbsWrap = gallery.querySelector('.tg-thumbnails-wrap');
            var counterEl  = gallery.querySelector('.tg-counter__current');
            var scrollbar  = gallery.querySelector('.tg-scrollbar');
            var prevBtn    = gallery.querySelector('.tg-scrollbar__arrow--prev');
            var nextBtn    = gallery.querySelector('.tg-scrollbar__arrow--next');
            var track      = gallery.querySelector('.tg-scrollbar__track');
            var sbThumb    = gallery.querySelector('.tg-scrollbar__thumb');

            if (!mainImg || !thumbs.length) {
                return;
            }

            // ---- Custom scrollbar ----
            function getStep() {
                var firstThumb = scroller && scroller.querySelector('.tg-thumb');
                if (!firstThumb) {
                    return 0;
                }
                var styles = window.getComputedStyle(scroller);
                var gap    = parseFloat(styles.columnGap || styles.gap || '0') || 0;
                return firstThumb.getBoundingClientRect().width + gap;
            }

            function updateScrollbar() {
                if (!scroller || !scrollbar) { return; }

                // If the scroller hasn't been laid out yet (e.g. inside a
                // collapsed tab/accordion) clientWidth is 0; treat that as
                // "no overflow" so the bar stays hidden until a real size
                // arrives via ResizeObserver.
                if (scroller.clientWidth === 0) {
                    scrollbar.classList.add('tg-scrollbar--hidden');
                    if (thumbsWrap) {
                        thumbsWrap.classList.remove('tg-thumbnails-wrap--has-prev');
                        thumbsWrap.classList.remove('tg-thumbnails-wrap--has-next');
                    }
                    return;
                }

                var maxScroll = scroller.scrollWidth - scroller.clientWidth;
                // 2px tolerance absorbs sub-pixel rounding from borders /
                // box-sizing so a row that visually fits doesn't trigger
                // the scrollbar.
                var noOverflow = maxScroll <= 2;

                // Mobile edge-fade hints: toggle classes based on scroll position.
                // Runs before the no-overflow early-return so the classes also
                // clear correctly when the row no longer scrolls.
                if (thumbsWrap) {
                    thumbsWrap.classList.toggle('tg-thumbnails-wrap--has-prev', !noOverflow && scroller.scrollLeft > 1);
                    thumbsWrap.classList.toggle('tg-thumbnails-wrap--has-next', !noOverflow && scroller.scrollLeft < (maxScroll - 1));
                }

                scrollbar.classList.toggle('tg-scrollbar--hidden', noOverflow);
                if (noOverflow) { return; }

                var atStart = scroller.scrollLeft <= 1;
                var atEnd   = scroller.scrollLeft >= maxScroll - 1;
                if (prevBtn) {
                    prevBtn.classList.toggle('tg-scrollbar__arrow--disabled', atStart);
                }
                if (nextBtn) {
                    nextBtn.classList.toggle('tg-scrollbar__arrow--disabled', atEnd);
                }

                if (track && sbThumb) {
                    var trackWidth = track.clientWidth;
                    var ratio      = scroller.clientWidth / scroller.scrollWidth;
                    var thumbWidth = Math.max(24, Math.round(trackWidth * ratio));
                    var maxThumb   = trackWidth - thumbWidth;
                    var pos        = maxScroll > 0 ? (scroller.scrollLeft / maxScroll) * maxThumb : 0;

                    sbThumb.style.width = thumbWidth + 'px';
                    sbThumb.style.transform = 'translateX(' + pos + 'px)';
                }
            }

            if (scroller && prevBtn) {
                prevBtn.addEventListener('click', function () {
                    scroller.scrollBy({ left: -getStep(), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
                });
            }
            if (scroller && nextBtn) {
                nextBtn.addEventListener('click', function () {
                    scroller.scrollBy({ left: getStep(), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
                });
            }
            if (scroller) {
                scroller.addEventListener('scroll', updateScrollbar, { passive: true });
                window.addEventListener('resize', updateScrollbar);
                updateScrollbar();
                window.requestAnimationFrame(updateScrollbar);

                // Recompute once each thumbnail image finishes loading —
                // intrinsic dimensions can shift the row's scrollWidth
                // slightly even with fixed-width thumb buttons.
                var thumbImgs = scroller.querySelectorAll('.tg-thumb img');
                thumbImgs.forEach(function (img) {
                    if (img.complete) { return; }
                    img.addEventListener('load', updateScrollbar, { once: true });
                    img.addEventListener('error', updateScrollbar, { once: true });
                });

                // Observe size changes on the scroller and its wrapper so
                // the bar reacts to: parent container resizes (Theme
                // Builder responsive preview, sidebar collapse), the
                // gallery becoming visible inside a previously-collapsed
                // tab/accordion, and CSS breakpoint changes (120↔90px
                // thumbs).
                if (typeof ResizeObserver !== 'undefined') {
                    var ro = new ResizeObserver(function () {
                        updateScrollbar();
                    });
                    ro.observe(scroller);
                    if (thumbsWrap) { ro.observe(thumbsWrap); }
                }
            }

            // ---- Drag the scrollbar thumb ----
            if (track && sbThumb && scroller) {
                var dragState = null;

                function onPointerMove(e) {
                    if (!dragState) { return; }
                    var trackWidth = track.clientWidth;
                    var thumbWidth = sbThumb.getBoundingClientRect().width;
                    var maxThumb   = trackWidth - thumbWidth;
                    if (maxThumb <= 0) { return; }

                    var deltaX  = e.clientX - dragState.startX;
                    var newPos  = Math.min(maxThumb, Math.max(0, dragState.startThumb + deltaX));
                    var ratio   = newPos / maxThumb;
                    var maxScroll = scroller.scrollWidth - scroller.clientWidth;

                    scroller.scrollLeft = ratio * maxScroll;
                }

                function onPointerUp(e) {
                    if (!dragState) { return; }
                    sbThumb.classList.remove('tg-scrollbar__thumb--dragging');
                    if (sbThumb.releasePointerCapture && dragState.pointerId !== undefined) {
                        try { sbThumb.releasePointerCapture(dragState.pointerId); } catch (err) {}
                    }
                    dragState = null;
                    document.removeEventListener('pointermove', onPointerMove);
                    document.removeEventListener('pointerup', onPointerUp);
                    document.removeEventListener('pointercancel', onPointerUp);
                }

                sbThumb.addEventListener('pointerdown', function (e) {
                    e.preventDefault();
                    var transform = sbThumb.style.transform || '';
                    var match = transform.match(/translateX\(([-\d.]+)px\)/);
                    var startThumb = match ? parseFloat(match[1]) : 0;
                    dragState = {
                        startX: e.clientX,
                        startThumb: startThumb,
                        pointerId: e.pointerId
                    };
                    sbThumb.classList.add('tg-scrollbar__thumb--dragging');
                    if (sbThumb.setPointerCapture) {
                        try { sbThumb.setPointerCapture(e.pointerId); } catch (err) {}
                    }
                    document.addEventListener('pointermove', onPointerMove);
                    document.addEventListener('pointerup', onPointerUp);
                    document.addEventListener('pointercancel', onPointerUp);
                });

                // Click on the track (outside the thumb) jumps roughly one page.
                track.addEventListener('pointerdown', function (e) {
                    if (e.target === sbThumb) { return; }
                    var rect = track.getBoundingClientRect();
                    var clickX = e.clientX - rect.left;
                    var thumbRect = sbThumb.getBoundingClientRect();
                    var thumbLeft = thumbRect.left - rect.left;
                    var direction = clickX < thumbLeft ? -1 : 1;
                    scroller.scrollBy({
                        left: direction * scroller.clientWidth * 0.8,
                        behavior: prefersReducedMotion() ? 'auto' : 'smooth'
                    });
                });
            }

            // ---- Drag-to-scroll the thumbnail row (mouse / pen) ----
            if (scroller) {
                var rowDrag    = null;
                var DRAG_THRESHOLD = 5; // px before we treat it as a drag

                function onRowMove(e) {
                    if (!rowDrag) { return; }
                    var deltaX = e.clientX - rowDrag.startX;

                    if (!rowDrag.dragging && Math.abs(deltaX) > DRAG_THRESHOLD) {
                        rowDrag.dragging = true;
                        scroller.classList.add('tg-thumbnails--dragging');
                        if (scroller.setPointerCapture) {
                            try { scroller.setPointerCapture(rowDrag.pointerId); } catch (err) {}
                        }
                    }

                    if (rowDrag.dragging) {
                        e.preventDefault();
                        scroller.scrollLeft = rowDrag.startScroll - deltaX;
                    }
                }

                function onRowUp(e) {
                    if (!rowDrag) { return; }
                    var wasDragging = rowDrag.dragging;
                    if (scroller.releasePointerCapture && rowDrag.pointerId !== undefined) {
                        try { scroller.releasePointerCapture(rowDrag.pointerId); } catch (err) {}
                    }
                    scroller.classList.remove('tg-thumbnails--dragging');
                    rowDrag = null;
                    document.removeEventListener('pointermove', onRowMove);
                    document.removeEventListener('pointerup', onRowUp);
                    document.removeEventListener('pointercancel', onRowUp);

                    // Suppress the synthetic click that follows a drag.
                    if (wasDragging) {
                        var suppress = function (ev) {
                            ev.stopPropagation();
                            ev.preventDefault();
                            scroller.removeEventListener('click', suppress, true);
                        };
                        scroller.addEventListener('click', suppress, true);
                    }
                }

                scroller.addEventListener('pointerdown', function (e) {
                    // Ignore non-primary buttons and touch (touch already scrolls natively).
                    if (e.button !== 0 || e.pointerType === 'touch') { return; }
                    rowDrag = {
                        startX: e.clientX,
                        startScroll: scroller.scrollLeft,
                        pointerId: e.pointerId,
                        dragging: false
                    };
                    document.addEventListener('pointermove', onRowMove);
                    document.addEventListener('pointerup', onRowUp);
                    document.addEventListener('pointercancel', onRowUp);
                });

                // Prevent native image drag-ghost from interfering.
                scroller.addEventListener('dragstart', function (e) {
                    e.preventDefault();
                });
            }

            thumbs.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    activateThumb(btn);
                });
            });

            // ---- Image swap (token-based, transitionend, reduced-motion aware) ----
            var swapToken = 0;
            var SWAP_FALLBACK_MS = 400; // safety net if transitionend never fires

            function activateThumb(btn, opts) {
                opts = opts || {};
                var newSrc        = btn.getAttribute('data-large');
                var newAlt        = btn.getAttribute('data-alt') || '';
                var newSrcset     = btn.getAttribute('data-large-srcset') || '';
                var newSizes      = btn.getAttribute('data-large-sizes') || '';
                var newW          = btn.getAttribute('data-large-w');
                var newH          = btn.getAttribute('data-large-h');

                // Always update the active state immediately for visual feedback.
                thumbs.forEach(function (t) {
                    var isActive = (t === btn);
                    t.classList.toggle('tg-thumb--active', isActive);
                    t.setAttribute('aria-pressed', isActive ? 'true' : 'false');
                    // Roving tabindex (A1): only the active thumb is in the tab order.
                    t.setAttribute('tabindex', isActive ? '0' : '-1');
                });

                // Update mobile counter pill ("3 / 6").
                if (counterEl) {
                    var idx = Array.prototype.indexOf.call(thumbs, btn);
                    if (idx >= 0) {
                        counterEl.textContent = String(idx + 1);
                    }
                }

                // Scroll the active thumbnail into view.
                btn.scrollIntoView({
                    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                    inline: 'center',
                    block: 'nearest'
                });

                // Move keyboard focus to the active thumb when requested
                // (used by ←/→/Home/End so focus follows the active state).
                if (opts.focus) {
                    try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); }
                }

                if (mainImg.src === newSrc && mainImg.getAttribute('srcset') === newSrcset) {
                    return; // Already showing this image.
                }

                var token = ++swapToken;

                function applyResponsiveAttrs() {
                    if (newSrcset) {
                        mainImg.setAttribute('srcset', newSrcset);
                        mainImg.setAttribute('sizes', newSizes || '');
                    } else {
                        mainImg.removeAttribute('srcset');
                        mainImg.removeAttribute('sizes');
                    }
                    if (newW && newH) {
                        mainImg.setAttribute('width', newW);
                        mainImg.setAttribute('height', newH);
                    }
                }

                // Reduced motion or no transition → swap instantly.
                if (prefersReducedMotion()) {
                    applyResponsiveAttrs();
                    mainImg.src = newSrc;
                    mainImg.alt = newAlt;
                    mainImg.style.opacity = '1';
                    return;
                }

                // Fade out → swap → fade in. Cancel if a newer swap arrives.
                mainImg.style.opacity = '0';

                var swapped = false;
                var doSwap = function () {
                    if (swapped || token !== swapToken) { return; }
                    swapped = true;
                    mainImg.removeEventListener('transitionend', onFadeOut);
                    applyResponsiveAttrs();
                    mainImg.src = newSrc;
                    mainImg.alt = newAlt;
                    mainImg.style.opacity = '1';
                };
                var onFadeOut = function (ev) {
                    if (ev.propertyName !== 'opacity') { return; }
                    doSwap();
                };

                mainImg.addEventListener('transitionend', onFadeOut);
                window.setTimeout(doSwap, SWAP_FALLBACK_MS);
            }

            // ---- A1: roving-tabindex keyboard navigation across thumbs ----
            function getActiveThumbIndex() {
                for (var i = 0; i < thumbs.length; i++) {
                    if (thumbs[i].classList.contains('tg-thumb--active')) {
                        return i;
                    }
                }
                return -1;
            }

            if (scroller && thumbs.length > 1) {
                scroller.addEventListener('keydown', function (e) {
                    // Only handle when focus is inside a thumb of this row.
                    var target = e.target;
                    if (!target || !target.classList || !target.classList.contains('tg-thumb')) {
                        return;
                    }

                    var current = getActiveThumbIndex();
                    if (current === -1) { current = 0; }
                    var nextIndex = -1;

                    switch (e.key) {
                        case 'ArrowRight':
                            nextIndex = Math.min(thumbs.length - 1, current + 1);
                            break;
                        case 'ArrowLeft':
                            nextIndex = Math.max(0, current - 1);
                            break;
                        case 'Home':
                            nextIndex = 0;
                            break;
                        case 'End':
                            nextIndex = thumbs.length - 1;
                            break;
                        default:
                            return;
                    }

                    if (nextIndex === -1 || nextIndex === current) {
                        e.preventDefault();
                        return;
                    }

                    e.preventDefault();
                    activateThumb(thumbs[nextIndex], { focus: true });
                });
            }

            // ---- Swipe gesture on the main image (touch / pen) ----
            // Click on the main image (any pointer type) opens the lightbox;
            // a swipe sets `suppressNextClick` so the synthetic click that
            // follows a touch swipe doesn't also pop the lightbox open.
            var SWIPE_DISTANCE = 40;  // px
            var SWIPE_MAX_TIME = 600; // ms

            if (mainWrap) {
                var swipeState = null;
                var suppressNextClick = false;

                mainWrap.addEventListener('pointerdown', function (e) {
                    swipeState = {
                        startX: e.clientX,
                        startY: e.clientY,
                        startTime: Date.now(),
                        pointerId: e.pointerId,
                        pointerType: e.pointerType
                    };
                    // Capture the pointer so the OS can't steal the gesture
                    // mid-drag (back-swipe on iOS, scroll on Android).
                    if ((e.pointerType === 'touch' || e.pointerType === 'pen') && mainWrap.setPointerCapture) {
                        try { mainWrap.setPointerCapture(e.pointerId); } catch (err) {}
                    }
                });

                mainWrap.addEventListener('pointerup', function (e) {
                    if (!swipeState || e.pointerId !== swipeState.pointerId) { return; }
                    var deltaX  = e.clientX - swipeState.startX;
                    var deltaY  = e.clientY - swipeState.startY;
                    var elapsed = Date.now() - swipeState.startTime;
                    var pType   = swipeState.pointerType;
                    swipeState = null;

                    var absX = Math.abs(deltaX);
                    var absY = Math.abs(deltaY);

                    // Touch / pen swipe → cycle thumbs and suppress the
                    // follow-up click so the lightbox doesn't open.
                    if ((pType === 'touch' || pType === 'pen') && thumbs.length > 1) {
                        if (absX >= SWIPE_DISTANCE && absX >= absY && elapsed <= SWIPE_MAX_TIME) {
                            var activeIndex = getActiveThumbIndex();
                            if (activeIndex !== -1) {
                                var nextIndex = deltaX < 0 ? activeIndex + 1 : activeIndex - 1;
                                if (nextIndex >= 0 && nextIndex < thumbs.length) {
                                    activateThumb(thumbs[nextIndex]);
                                }
                            }
                            // Suppress the synthetic click that *may* follow
                            // a touch swipe. If no click fires (the common
                            // case after a long swipe), auto-clear the flag
                            // so the next genuine tap opens the lightbox.
                            suppressNextClick = true;
                            window.setTimeout(function () {
                                suppressNextClick = false;
                            }, 400);
                        }
                    }
                });

                mainWrap.addEventListener('pointercancel', function () {
                    swipeState = null;
                });

                // `click` is the cross-platform "tap completed cleanly" event
                // and survives the pointer cancellations that iOS/Android can
                // throw at us when the user taps on an <img>. This is the
                // primary trigger for the lightbox.
                mainWrap.addEventListener('click', function (e) {
                    // Don't let the click bubble to a parent link/button.
                    if (suppressNextClick) {
                        suppressNextClick = false;
                        return;
                    }
                    openLightbox();
                });

                // Make the main image keyboard-activatable so Enter/Space
                // opens the lightbox without needing a mouse.
                mainWrap.setAttribute('tabindex', '0');
                mainWrap.setAttribute('role', 'button');
                if (!mainWrap.getAttribute('aria-label')) {
                    mainWrap.setAttribute('aria-label', 'Open image in full-screen viewer');
                }
                mainWrap.addEventListener('keydown', function (e) {
                    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                        e.preventDefault();
                        openLightbox();
                    }
                });
                mainWrap.style.cursor = 'zoom-in';
            }

            // =====================================================
            //   U1 — Lightbox / full-screen viewer (per gallery)
            // =====================================================
            var lightbox = null;
            var lbImg, lbCounter, lbPrev, lbNext, lbClose, lbBackdrop;
            var lbCurrentIndex = 0;
            var lbReturnFocus = null;
            var lbKeydownHandler = null;
            var lbSwipeState = null;

            function buildLightbox() {
                lightbox = document.createElement('div');
                lightbox.className = 'tg-lightbox';
                lightbox.setAttribute('role', 'dialog');
                lightbox.setAttribute('aria-modal', 'true');
                lightbox.setAttribute('aria-label', 'Image viewer');
                lightbox.setAttribute('hidden', '');

                lightbox.innerHTML =
                    '<div class="tg-lightbox__backdrop" data-tg-lb-close="1"></div>' +
                    '<div class="tg-lightbox__stage">' +
                        '<button type="button" class="tg-lightbox__close" aria-label="Close image viewer">' +
                            '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">' +
                                '<path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
                            '</svg>' +
                        '</button>' +
                        '<button type="button" class="tg-lightbox__nav tg-lightbox__nav--prev" aria-label="Previous image">' +
                            '<svg width="14" height="20" viewBox="0 0 14 20" aria-hidden="true" focusable="false">' +
                                '<path d="M12 2 L4 10 L12 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
                            '</svg>' +
                        '</button>' +
                        '<img class="tg-lightbox__img" alt="" />' +
                        '<button type="button" class="tg-lightbox__nav tg-lightbox__nav--next" aria-label="Next image">' +
                            '<svg width="14" height="20" viewBox="0 0 14 20" aria-hidden="true" focusable="false">' +
                                '<path d="M2 2 L10 10 L2 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
                            '</svg>' +
                        '</button>' +
                        '<div class="tg-lightbox__counter" aria-live="polite"></div>' +
                    '</div>';

                document.body.appendChild(lightbox);

                lbImg      = lightbox.querySelector('.tg-lightbox__img');
                lbCounter  = lightbox.querySelector('.tg-lightbox__counter');
                lbPrev     = lightbox.querySelector('.tg-lightbox__nav--prev');
                lbNext     = lightbox.querySelector('.tg-lightbox__nav--next');
                lbClose    = lightbox.querySelector('.tg-lightbox__close');
                lbBackdrop = lightbox.querySelector('.tg-lightbox__backdrop');

                lbPrev.addEventListener('click', function () { lbGoTo(lbCurrentIndex - 1); });
                lbNext.addEventListener('click', function () { lbGoTo(lbCurrentIndex + 1); });
                lbClose.addEventListener('click', closeLightbox);
                lbBackdrop.addEventListener('click', closeLightbox);

                // Touch swipe inside the lightbox stage.
                var stage = lightbox.querySelector('.tg-lightbox__stage');
                stage.addEventListener('pointerdown', function (e) {
                    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') { return; }
                    if (e.target === lbPrev || e.target === lbNext || e.target === lbClose ||
                        (lbPrev && lbPrev.contains(e.target)) ||
                        (lbNext && lbNext.contains(e.target)) ||
                        (lbClose && lbClose.contains(e.target))) {
                        return;
                    }
                    lbSwipeState = {
                        startX: e.clientX,
                        startY: e.clientY,
                        startTime: Date.now(),
                        pointerId: e.pointerId
                    };
                });
                stage.addEventListener('pointerup', function (e) {
                    if (!lbSwipeState || e.pointerId !== lbSwipeState.pointerId) { return; }
                    var deltaX  = e.clientX - lbSwipeState.startX;
                    var deltaY  = e.clientY - lbSwipeState.startY;
                    var elapsed = Date.now() - lbSwipeState.startTime;
                    lbSwipeState = null;
                    if (Math.abs(deltaX) < SWIPE_DISTANCE) { return; }
                    if (Math.abs(deltaX) < Math.abs(deltaY)) { return; }
                    if (elapsed > SWIPE_MAX_TIME) { return; }
                    lbGoTo(deltaX < 0 ? lbCurrentIndex + 1 : lbCurrentIndex - 1);
                });
                stage.addEventListener('pointercancel', function () { lbSwipeState = null; });
            }

            function lbGetThumbData(index) {
                if (index < 0 || index >= thumbs.length) { return null; }
                var btn = thumbs[index];
                return {
                    full:   btn.getAttribute('data-full') || btn.getAttribute('data-large') || '',
                    srcset: btn.getAttribute('data-large-srcset') || '',
                    sizes:  '100vw',
                    w:      btn.getAttribute('data-large-w'),
                    h:      btn.getAttribute('data-large-h'),
                    alt:    btn.getAttribute('data-alt') || ''
                };
            }

            function lbRender() {
                var data = lbGetThumbData(lbCurrentIndex);
                if (!data) { return; }
                lbImg.removeAttribute('srcset');
                lbImg.removeAttribute('sizes');
                lbImg.src = data.full;
                if (data.srcset) {
                    lbImg.setAttribute('srcset', data.srcset);
                    lbImg.setAttribute('sizes', data.sizes);
                }
                if (data.w && data.h) {
                    lbImg.setAttribute('width', data.w);
                    lbImg.setAttribute('height', data.h);
                }
                lbImg.alt = data.alt;

                var total = thumbs.length;
                lbCounter.textContent = (lbCurrentIndex + 1) + ' / ' + total;

                lbPrev.disabled = (lbCurrentIndex <= 0);
                lbNext.disabled = (lbCurrentIndex >= total - 1);
            }

            function lbGoTo(index) {
                if (index < 0 || index >= thumbs.length) { return; }
                lbCurrentIndex = index;
                lbRender();
                // Sync the underlying gallery so closing the lightbox leaves
                // the page in a consistent state.
                activateThumb(thumbs[index]);
            }

            function trapFocus(e) {
                if (e.key !== 'Tab' || !lightbox) { return; }
                var focusables = lightbox.querySelectorAll(
                    'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
                );
                if (!focusables.length) { return; }
                var first = focusables[0];
                var last  = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }

            function openLightbox() {
                if (!thumbs.length) { return; }
                if (!lightbox) { buildLightbox(); }

                lbCurrentIndex = Math.max(0, getActiveThumbIndex());
                lbReturnFocus = document.activeElement;

                lightbox.removeAttribute('hidden');
                // Force a reflow before adding the open class so the
                // CSS transition fires (only when motion isn't reduced).
                /* eslint-disable no-unused-expressions */
                lightbox.offsetWidth;
                /* eslint-enable no-unused-expressions */
                lightbox.classList.add('tg-lightbox--open');
                document.body.classList.add('tg-lightbox-open');

                lbRender();

                // Focus the close button initially (per WAI-ARIA dialog pattern).
                window.setTimeout(function () {
                    if (lbClose) { lbClose.focus(); }
                }, 0);

                lbKeydownHandler = function (e) {
                    switch (e.key) {
                        case 'Escape':
                            e.preventDefault();
                            closeLightbox();
                            break;
                        case 'ArrowRight':
                            e.preventDefault();
                            lbGoTo(lbCurrentIndex + 1);
                            break;
                        case 'ArrowLeft':
                            e.preventDefault();
                            lbGoTo(lbCurrentIndex - 1);
                            break;
                        case 'Home':
                            e.preventDefault();
                            lbGoTo(0);
                            break;
                        case 'End':
                            e.preventDefault();
                            lbGoTo(thumbs.length - 1);
                            break;
                        case 'Tab':
                            trapFocus(e);
                            break;
                    }
                };
                document.addEventListener('keydown', lbKeydownHandler);
            }

            function closeLightbox() {
                if (!lightbox) { return; }
                lightbox.classList.remove('tg-lightbox--open');
                lightbox.setAttribute('hidden', '');
                document.body.classList.remove('tg-lightbox-open');

                if (lbKeydownHandler) {
                    document.removeEventListener('keydown', lbKeydownHandler);
                    lbKeydownHandler = null;
                }

                if (lbReturnFocus && typeof lbReturnFocus.focus === 'function') {
                    try { lbReturnFocus.focus({ preventScroll: true }); } catch (e) { lbReturnFocus.focus(); }
                }
                lbReturnFocus = null;
            }
        });
    });
})();
