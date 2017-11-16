/**
 * Created by Gal on 16/11/2017.
 */
var array = ['snow-particles.json', 'network-particles.json'];
var randomNumber = Math.floor(Math.random()*array.length);
particlesJS.load('particles-js', array[randomNumber], function() {
    console.log('particles.js config loaded');
});

window.dataLayer = window.dataLayer || [];
function gtag(){
    dataLayer.push(arguments);
}
gtag('js', new Date());
gtag('config', 'UA-109612141-1');

/**
 * Function that tracks a click on an outbound link in Analytics.
 * This function takes a valid URL string as an argument, and uses that URL string
 * as the event label. Setting the transport method to 'beacon' lets the hit be sent
 * using 'navigator.sendBeacon' in browser that support it.
 */
var trackOutboundLink = function(url, isEmail) {
    if (isEmail) {
        gtag('event', 'click', {
            'event_category': 'outbound',
            'event_label': url,
            'transport_type': 'beacon',
            'event_callback': function() {
                window.open(url, '', 'toolbar=0,scrollbars=0,location=0,statusbar=0,menubar=0,resizable=0,width=500,height=300');
                return false;
            }
        });
    } else {
        gtag('event', 'click', {
            'event_category': 'outbound',
            'event_label': url,
            'transport_type': 'beacon',
            'event_callback': function(){
                document.location = url;
            }
        });
    }
};