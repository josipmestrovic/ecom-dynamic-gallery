<?php
/**
 * Helpers — post-id resolution and image collection for the gallery
 * shortcode. Pure functions, no side effects.
 *
 * @package Ecom\DynamicGallery
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Resolve the post ID the gallery should render for.
 *
 * Honors an explicit `post_id` shortcode attribute first, then falls back
 * to `get_the_ID()`. Inside Divi Theme Builder templates `get_the_ID()`
 * returns the template's own ID (post_type `et_template`); in that case
 * we use `get_queried_object_id()` instead so the gallery resolves to the
 * post being viewed.
 *
 * @param int $atts_post_id Value of the shortcode `post_id` attribute (0 if not set).
 * @return int Resolved post ID, or 0 if none could be determined.
 */
function ecom_dg_resolve_post_id( $atts_post_id ) {
    $post_id = absint( $atts_post_id );

    if ( ! $post_id ) {
        $post_id = get_the_ID();
    }
    if ( ! $post_id || get_post_type( $post_id ) === 'et_template' ) {
        $queried = get_queried_object_id();
        if ( $queried ) {
            $post_id = $queried;
        }
    }

    return (int) $post_id;
}

/**
 * `sizes` hint for the main image: spans the gallery wrapper
 * (`max-width: 800px`) and goes full-viewport below that.
 */
function ecom_dg_main_sizes() {
    return '(max-width: 800px) 100vw, 800px';
}

/**
 * `sizes` hint for thumbnail images: 90px on mobile (≤767px),
 * 120px otherwise. Both DPR-aware via `srcset`.
 */
function ecom_dg_thumb_sizes() {
    return '(max-width: 767px) 90px, 120px';
}

/**
 * Build a normalized per-image entry from an attachment ID.
 *
 * Returns the data needed by the gallery render:
 *   - URL strings for the thumb / large / full sizes
 *   - intrinsic dimensions for both <img> tags (eliminates CLS)
 *   - srcset/sizes hints for both <img> tags (responsive transfers)
 *   - pre-escaped alt text
 *
 * @param int $id Attachment ID.
 * @return array|null Entry array, or null when the attachment yields no usable URL.
 */
function ecom_dg_build_entry( $id ) {
    $id = (int) $id;
    if ( $id <= 0 ) {
        return null;
    }

    $large_src = wp_get_attachment_image_src( $id, 'large' );
    $full_src  = wp_get_attachment_image_src( $id, 'full' );
    $med_src   = wp_get_attachment_image_src( $id, 'medium' );

    $large_url = $large_src ? $large_src[0] : ( $full_src ? $full_src[0] : '' );
    $large_w   = $large_src ? (int) $large_src[1] : ( $full_src ? (int) $full_src[1] : 0 );
    $large_h   = $large_src ? (int) $large_src[2] : ( $full_src ? (int) $full_src[2] : 0 );

    $full_url  = $full_src ? $full_src[0] : $large_url;
    $full_w    = $full_src ? (int) $full_src[1] : $large_w;
    $full_h    = $full_src ? (int) $full_src[2] : $large_h;

    $thumb_url = $med_src ? $med_src[0] : $large_url;
    $thumb_w   = $med_src ? (int) $med_src[1] : $large_w;
    $thumb_h   = $med_src ? (int) $med_src[2] : $large_h;

    if ( ! $large_url ) {
        return null;
    }

    $srcset_large = wp_get_attachment_image_srcset( $id, 'large' );
    $srcset_thumb = wp_get_attachment_image_srcset( $id, 'medium' );

    return array(
        'id'           => $id,
        'thumb'        => $thumb_url,
        'thumb_w'      => $thumb_w,
        'thumb_h'      => $thumb_h,
        'srcset_thumb' => $srcset_thumb ? $srcset_thumb : '',
        'sizes_thumb'  => ecom_dg_thumb_sizes(),
        'large'        => $large_url,
        'large_w'      => $large_w,
        'large_h'      => $large_h,
        'srcset_large' => $srcset_large ? $srcset_large : '',
        'sizes_large'  => ecom_dg_main_sizes(),
        'full'         => $full_url,
        'full_w'       => $full_w,
        'full_h'       => $full_h,
        'alt'          => esc_attr( (string) get_post_meta( $id, '_wp_attachment_image_alt', true ) ),
    );
}

/**
 * Collect all images for a given post.
 *
 * Reads the ACF `featured_image` field (required) and the ACF gallery
 * field `gallery` (optional, capped at 16). Normalizes any entries
 * stored as plain attachment IDs, dedupes the featured image out of the
 * gallery if present, and returns a render-ready array.
 *
 * Each entry in `all_thumbs` carries the keys produced by
 * `ecom_dg_build_entry()` (id, thumb/large/full URLs, intrinsic
 * dimensions, srcset, sizes, alt).
 *
 * @param int $post_id Post ID.
 * @return array|null {
 *     @type string $featured_full_url  URL used in the main <img> src.
 *     @type string $featured_alt       Pre-escaped (esc_attr) alt for the main image.
 *     @type array  $all_thumbs         List of normalized entries. Featured first.
 *     @type bool   $has_gallery        True when the ACF gallery yielded at least one image.
 * }
 *     Returns null when no usable featured image is present (caller should bail).
 */
function ecom_dg_collect_images( $post_id ) {
    // Featured image from ACF field "featured_image" (Image Array format).
    $featured_field = get_field( 'featured_image', $post_id );

    if ( empty( $featured_field ) || ! is_array( $featured_field ) ) {
        return null;
    }

    $featured_id = ! empty( $featured_field['ID'] ) ? (int) $featured_field['ID'] : 0;
    if ( ! $featured_id ) {
        return null;
    }

    $featured_entry = ecom_dg_build_entry( $featured_id );
    if ( null === $featured_entry ) {
        return null;
    }

    // ACF Gallery field (return format: Image Array or Image ID).
    $acf_gallery = get_field( 'gallery', $post_id );
    $gallery     = array();

    if ( ! empty( $acf_gallery ) && is_array( $acf_gallery ) ) {
        // Cap at 16 gallery images.
        $acf_gallery = array_slice( $acf_gallery, 0, 16 );

        foreach ( $acf_gallery as $img ) {
            $img_id = 0;
            if ( is_numeric( $img ) ) {
                $img_id = (int) $img;
            } elseif ( is_array( $img ) && ! empty( $img['ID'] ) ) {
                $img_id = (int) $img['ID'];
            }

            if ( ! $img_id ) {
                continue;
            }

            // Skip duplicate of featured image.
            if ( $img_id === $featured_id ) {
                continue;
            }

            $entry = ecom_dg_build_entry( $img_id );
            if ( null === $entry ) {
                continue;
            }

            $gallery[] = $entry;
        }
    }

    return array(
        'featured_full_url' => $featured_entry['large'],
        'featured_alt'      => $featured_entry['alt'],
        'all_thumbs'        => array_merge( array( $featured_entry ), $gallery ),
        'has_gallery'       => count( $gallery ) > 0,
    );
}

/**
 * Collect gallery images from an explicit list of attachment IDs.
 *
 * Mirrors `ecom_dg_collect_images()` for non-ACF use cases (About Us
 * pages, landing pages, anywhere images aren't tied to a single post).
 * Returns the same array shape so the render code doesn't care which
 * source produced it.
 *
 * @param int[] $ids         Attachment IDs in display order.
 * @param int   $featured_id Optional. Attachment ID promoted to the
 *                           main image slot. Must appear in $ids;
 *                           otherwise the first valid ID wins.
 * @return array|null Same shape as ecom_dg_collect_images(),
 *                    or null when no IDs resolve to a usable attachment.
 */
function ecom_dg_collect_images_from_ids( $ids, $featured_id = 0 ) {
    $ids         = array_values( array_unique( array_filter( array_map( 'absint', (array) $ids ) ) ) );
    $featured_id = absint( $featured_id );

    if ( empty( $ids ) ) {
        return null;
    }

    // Match the ACF path's cap of 16 thumbnails.
    $ids = array_slice( $ids, 0, 16 );

    // Build a normalized entry for each valid attachment, keyed by ID.
    $entries = array();
    foreach ( $ids as $id ) {
        $entry = ecom_dg_build_entry( $id );
        if ( null === $entry ) {
            continue;
        }
        $entries[ $id ] = $entry;
    }

    if ( empty( $entries ) ) {
        return null;
    }

    // Promote the featured entry; default = first valid ID.
    if ( ! $featured_id || ! isset( $entries[ $featured_id ] ) ) {
        $featured_id = (int) array_key_first( $entries );
    }

    $featured = $entries[ $featured_id ];
    unset( $entries[ $featured_id ] );

    $rest = array_values( $entries );

    return array(
        'featured_full_url' => $featured['large'],
        'featured_alt'      => $featured['alt'],
        'all_thumbs'        => array_merge( array( $featured ), $rest ),
        'has_gallery'       => count( $rest ) > 0,
    );
}
