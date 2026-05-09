<?php
/**
 * Plugin Name: Ecom Dynamic Gallery
 * Description: Shortcode [ecom_gallery] that renders an ACF-driven
 *              featured image + gallery as a main image with a
 *              horizontal-scrolling thumbnail row and full-screen
 *              lightbox. Also supports a reusable mode that takes an
 *              explicit list of attachment IDs.
 * Author:      Josip Meštrović
 * Version:     1.0.0
 * License:     MIT
 *
 * This is a self-contained module — drop it into a theme or as an
 * mu-plugin. To activate from a (child) theme, add the following line
 * to your `functions.php`:
 *
 *     require_once get_stylesheet_directory() . '/dynamic-gallery/dynamic-gallery.php';
 *
 * File structure:
 *   dynamic-gallery/
 *   ├── dynamic-gallery.php       ← this bootstrap (loads modules below)
 *   ├── dynamic-gallery.css       ← gallery styles
 *   ├── dynamic-gallery.js        ← thumbnail click → main-image swap, lightbox
 *   ├── composer.json
 *   ├── LICENSE
 *   ├── README.md                 ← module documentation
 *   └── includes/
 *       ├── assets.php            ← register CSS/JS
 *       ├── helpers.php           ← post-id resolver + image collector
 *       └── shortcode-gallery.php ← [ecom_gallery]
 *
 * Adding another shortcode (e.g. grid view) = drop a new
 * `includes/shortcode-*.php` file and `require_once` it below.
 *
 * @package Ecom\DynamicGallery
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

if ( ! defined( 'ECOM_DG_DIR' ) ) {
    define( 'ECOM_DG_DIR', __DIR__ );
}
if ( ! defined( 'ECOM_DG_VERSION' ) ) {
    define( 'ECOM_DG_VERSION', '1.0.0' );
}

/*
 * Load order:
 *   1. assets.php             — registers CSS/JS used by the shortcode.
 *   2. helpers.php            — resolve_post_id() + collect_images() used by the shortcode.
 *   3. shortcode-*.php files  — each shortcode is self-contained.
 */
require_once ECOM_DG_DIR . '/includes/assets.php';
require_once ECOM_DG_DIR . '/includes/helpers.php';
require_once ECOM_DG_DIR . '/includes/shortcode-gallery.php';
