<?php
/**
 * Assets — register the front-end CSS and JS for the gallery shortcode.
 *
 * Registration only. The shortcode render callback calls `wp_enqueue_*`
 * itself so the assets are not loaded site-wide.
 *
 * Asset URLs/paths are derived from `ECOM_DG_DIR` so the module works
 * whether it lives under a (child) theme or under `mu-plugins/`.
 *
 * @package Ecom\DynamicGallery
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_action( 'wp_enqueue_scripts', 'ecom_dg_enqueue_assets' );
function ecom_dg_enqueue_assets() {
    // Resolve the module's public URL from its filesystem path. Works
    // for any install location under WP_CONTENT_DIR (theme, mu-plugin,
    // regular plugin). Override via the `ecom_dg_base_url` filter if
    // your install lives outside wp-content.
    $base_dir = ECOM_DG_DIR;
    $base_url = content_url( str_replace( wp_normalize_path( WP_CONTENT_DIR ), '', wp_normalize_path( $base_dir ) ) );
    $base_url = apply_filters( 'ecom_dg_base_url', $base_url, $base_dir );

    wp_register_style(
        'ecom-dynamic-gallery-css',
        $base_url . '/dynamic-gallery.css',
        array(),
        filemtime( $base_dir . '/dynamic-gallery.css' )
    );

    wp_register_script(
        'ecom-dynamic-gallery-js',
        $base_url . '/dynamic-gallery.js',
        array(),
        filemtime( $base_dir . '/dynamic-gallery.js' ),
        true
    );
}
