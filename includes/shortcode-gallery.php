<?php
/**
 * Shortcode: [ecom_gallery]
 *
 * Renders a main image plus a horizontal-scrolling thumbnail row. Click
 * behaviour (swap main image, lightbox, drag scroll) lives in
 * dynamic-gallery.js.
 *
 * Usage:
 *   [ecom_gallery]                                        ← current post (Theme Builder safe)
 *   [ecom_gallery post_id="42"]                           ← explicit post override
 *   [ecom_gallery images="123,124,125"]                   ← reusable mode (any page)
 *   [ecom_gallery images="123,124,125" featured="125"]    ← promote a specific image
 *
 * Data sources:
 *   - When `images` is provided, attachments are read directly from the
 *     Media Library and ACF is not consulted (post_id is ignored).
 *   - Otherwise (default), ACF fields on the resolved post:
 *       featured_image  (Image Array, required)
 *       gallery         (Gallery,    optional, capped at 16)
 *
 * @package Ecom\DynamicGallery
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_shortcode( 'ecom_gallery', 'ecom_dg_shortcode' );
function ecom_dg_shortcode( $atts ) {
    $atts = shortcode_atts( array(
        'post_id'  => 0,
        'images'   => '',
        'featured' => 0,
    ), $atts, 'ecom_gallery' );

    $data = null;

    // Reusable mode: explicit attachment IDs win and short-circuit the ACF path.
    if ( '' !== trim( (string) $atts['images'] ) ) {
        $ids  = array_map( 'absint', explode( ',', (string) $atts['images'] ) );
        $data = ecom_dg_collect_images_from_ids( $ids, absint( $atts['featured'] ) );
    }

    // ACF mode (default): resolve the post and read its fields.
    if ( null === $data ) {
        $post_id = ecom_dg_resolve_post_id( $atts['post_id'] );
        if ( ! $post_id ) {
            return '';
        }
        $data = ecom_dg_collect_images( $post_id );
    }

    if ( null === $data ) {
        return '';
    }

    $featured_full_url = $data['featured_full_url'];
    $featured_alt      = $data['featured_alt'];
    $all_thumbs        = $data['all_thumbs'];
    $has_gallery       = $data['has_gallery'];

    // Featured image responsive-source data (entry 0 = featured).
    $featured_entry        = isset( $all_thumbs[0] ) ? $all_thumbs[0] : array();
    $featured_w            = ! empty( $featured_entry['large_w'] ) ? (int) $featured_entry['large_w'] : 0;
    $featured_h            = ! empty( $featured_entry['large_h'] ) ? (int) $featured_entry['large_h'] : 0;
    $featured_srcset_large = ! empty( $featured_entry['srcset_large'] ) ? $featured_entry['srcset_large'] : '';
    $featured_sizes_large  = ! empty( $featured_entry['sizes_large'] ) ? $featured_entry['sizes_large'] : '';

    $total_images = count( $all_thumbs );

    // Enqueue assets (registered in includes/assets.php).
    wp_enqueue_style( 'ecom-dynamic-gallery-css' );
    wp_enqueue_script( 'ecom-dynamic-gallery-js' );

    ob_start();
    ?>
    <div class="tg-gallery">
        <!-- Main / big image (live region: announces alt-text on swap) -->
        <div
            class="tg-main-image"
            role="region"
            aria-roledescription="<?php esc_attr_e( 'Image gallery main view', 'ecom-dynamic-gallery' ); ?>"
            aria-live="polite"
            aria-atomic="true"
        >
            <img
                id="tg-main-img"
                src="<?php echo esc_url( $featured_full_url ); ?>"
                <?php if ( $featured_srcset_large ) : ?>
                srcset="<?php echo esc_attr( $featured_srcset_large ); ?>"
                sizes="<?php echo esc_attr( $featured_sizes_large ); ?>"
                <?php endif; ?>
                <?php if ( $featured_w && $featured_h ) : ?>
                width="<?php echo esc_attr( $featured_w ); ?>"
                height="<?php echo esc_attr( $featured_h ); ?>"
                <?php endif; ?>
                alt="<?php echo esc_attr( $featured_alt ); ?>"
                fetchpriority="high"
            />
            <?php if ( $has_gallery ) : ?>
                <div class="tg-counter" aria-hidden="true">
                    <span class="tg-counter__current">1</span><span class="tg-counter__sep">/</span><span class="tg-counter__total"><?php echo esc_html( $total_images ); ?></span>
                </div>
            <?php endif; ?>
        </div>

        <?php if ( $has_gallery ) : ?>
            <!-- Thumbnail row — horizontal scroll. Outer wrap hosts the
                 mobile edge-fade hints (left/right gradients toggled
                 via JS classes). -->
            <div class="tg-thumbnails-wrap">
            <div class="tg-thumbnails">
                <?php foreach ( $all_thumbs as $index => $thumb ) : ?>
                    <?php
                    $is_active   = ( 0 === $index );
                    $thumb_label = $thumb['alt'] ? $thumb['alt'] : sprintf( 'Gallery image %d', $index + 1 );

                    $t_thumb_w      = ! empty( $thumb['thumb_w'] ) ? (int) $thumb['thumb_w'] : 0;
                    $t_thumb_h      = ! empty( $thumb['thumb_h'] ) ? (int) $thumb['thumb_h'] : 0;
                    $t_srcset_thumb = ! empty( $thumb['srcset_thumb'] ) ? $thumb['srcset_thumb'] : '';
                    $t_sizes_thumb  = ! empty( $thumb['sizes_thumb'] ) ? $thumb['sizes_thumb'] : '';

                    $t_large_w      = ! empty( $thumb['large_w'] ) ? (int) $thumb['large_w'] : 0;
                    $t_large_h      = ! empty( $thumb['large_h'] ) ? (int) $thumb['large_h'] : 0;
                    $t_srcset_large = ! empty( $thumb['srcset_large'] ) ? $thumb['srcset_large'] : '';
                    $t_sizes_large  = ! empty( $thumb['sizes_large'] ) ? $thumb['sizes_large'] : '';
                    $t_full_url     = ! empty( $thumb['full'] ) ? $thumb['full'] : $thumb['large'];
                    ?>
                    <button
                        class="tg-thumb<?php echo $is_active ? ' tg-thumb--active' : ''; ?>"
                        data-large="<?php echo esc_url( $thumb['large'] ); ?>"
                        <?php if ( $t_srcset_large ) : ?>
                        data-large-srcset="<?php echo esc_attr( $t_srcset_large ); ?>"
                        data-large-sizes="<?php echo esc_attr( $t_sizes_large ); ?>"
                        <?php endif; ?>
                        <?php if ( $t_large_w && $t_large_h ) : ?>
                        data-large-w="<?php echo esc_attr( $t_large_w ); ?>"
                        data-large-h="<?php echo esc_attr( $t_large_h ); ?>"
                        <?php endif; ?>
                        data-full="<?php echo esc_url( $t_full_url ); ?>"
                        data-alt="<?php echo esc_attr( $thumb['alt'] ); ?>"
                        type="button"
                        tabindex="<?php echo $is_active ? '0' : '-1'; ?>"
                        aria-pressed="<?php echo $is_active ? 'true' : 'false'; ?>"
                        aria-label="<?php echo esc_attr( $thumb_label ); ?>"
                    >
                        <img
                            src="<?php echo esc_url( $thumb['thumb'] ); ?>"
                            <?php if ( $t_srcset_thumb ) : ?>
                            srcset="<?php echo esc_attr( $t_srcset_thumb ); ?>"
                            sizes="<?php echo esc_attr( $t_sizes_thumb ); ?>"
                            <?php endif; ?>
                            <?php if ( $t_thumb_w && $t_thumb_h ) : ?>
                            width="<?php echo esc_attr( $t_thumb_w ); ?>"
                            height="<?php echo esc_attr( $t_thumb_h ); ?>"
                            <?php endif; ?>
                            alt="<?php echo esc_attr( $thumb['alt'] ); ?>"
                            loading="lazy"
                            decoding="async"
                        />
                    </button>
                <?php endforeach; ?>
            </div>
            </div><!-- /.tg-thumbnails-wrap -->

            <!-- Custom scrollbar (arrows + draggable thumb).
                 Hidden by default; JS removes `tg-scrollbar--hidden` only
                 when the thumbnail row actually overflows its container. -->
            <div class="tg-scrollbar tg-scrollbar--hidden" aria-hidden="true">
                <button
                    class="tg-scrollbar__arrow tg-scrollbar__arrow--prev tg-scrollbar__arrow--disabled"
                    type="button"
                    tabindex="-1"
                    aria-label="<?php esc_attr_e( 'Scroll thumbnails left', 'ecom-dynamic-gallery' ); ?>"
                >
                    <svg width="8" height="9" viewBox="0 0 8 9" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
                        <path d="M5.96244e-08 4.33008L7.5 -4.95016e-05L7.5 8.66021L5.96244e-08 4.33008Z" fill="#9B9EA5"/>
                    </svg>
                </button>

                <div class="tg-scrollbar__track">
                    <div class="tg-scrollbar__thumb"></div>
                </div>

                <button
                    class="tg-scrollbar__arrow tg-scrollbar__arrow--next"
                    type="button"
                    tabindex="-1"
                    aria-label="<?php esc_attr_e( 'Scroll thumbnails right', 'ecom-dynamic-gallery' ); ?>"
                >
                    <svg width="8" height="9" viewBox="0 0 8 9" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
                        <path d="M5.96244e-08 4.33008L7.5 -4.95016e-05L7.5 8.66021L5.96244e-08 4.33008Z" fill="#9B9EA5"/>
                    </svg>
                </button>
            </div>
        <?php endif; ?>
    </div>
    <?php
    return ob_get_clean();
}
