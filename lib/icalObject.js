import ICAL from "ical.js";

/**
 * IcalObject, deals with the ICAL api directly.
 * @alias IcalObject
 * @class
 * @param {String} vcalText Vcalendar Object in text
 */

export default class IcalObject {

    constructor(vcalText = "") {
        this.vcalText = vcalText
        this._data = null
        this._comp = null

        this.init()
    }


    /**
	 * Initialise property of the object
     * @returns {void}
     * 
     **/
    init() {
        this._data = ICAL.parse(this.vcalText)
        this._comp = new ICAL.Component(this.getArray())
    }

    /**
     * Return the Vcalendar Object as an Array
     * @returns {Array<ICAL.Object>} jCal Object containing the component 
     */
    getArray() {
        return this._data
    }

    /**
     * Returns an array of events which you can iterate trough
     *
     * @return {Array<ICAL.Event>} An array of ICAL events
     *
     * @example
     *
     *     this.getAllEvents().map(event => event.summary)
     */
    getAllEvents() {
        return this._comp.getAllSubcomponents().map(vevent => new ICAL.Event(vevent))
    }

}